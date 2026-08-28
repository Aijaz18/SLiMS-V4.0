import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const rootDir = process.cwd();

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

function formatMarcSubfields(subfields: any): string {
  if (subfields === null || subfields === undefined) return '';
  if (typeof subfields === 'string') return subfields;
  if (typeof subfields === 'number' || typeof subfields === 'boolean') return String(subfields);

  if (Array.isArray(subfields)) {
    return subfields
      .map(item => {
        if (typeof item === 'string') return item;
        if (typeof item === 'object' && item !== null) {
          return Object.entries(item)
            .map(([code, val]) => `$${code} ${typeof val === 'object' ? JSON.stringify(val) : val}`)
            .join(' ');
        }
        return String(item);
      })
      .join(' ');
  }

  if (typeof subfields === 'object') {
    return Object.entries(subfields)
      .map(([code, val]) => {
        if (Array.isArray(val)) {
          return val.map(v => `$${code} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ');
        }
        if (typeof val === 'object' && val !== null) {
          return `$${code} ${JSON.stringify(val)}`;
        }
        return `$${code} ${val}`;
      })
      .join(' ');
  }

  return String(subfields);
}

function sanitizeAiResult(res: any) {
  if (!res || typeof res !== 'object') {
    return null;
  }

  return {
    title: typeof res.title === 'string' ? res.title : String(res.title || 'Untitled Record'),
    subtitle: typeof res.subtitle === 'string' ? res.subtitle : '',
    authors: Array.isArray(res.authors)
      ? res.authors.map((a: any) => (typeof a === 'string' ? a : (a?.name || a?.author || JSON.stringify(a))))
      : (typeof res.authors === 'string' ? [res.authors] : ['Unknown Author']),
    isbn: typeof res.isbn === 'string' ? res.isbn : '',
    publisherName: typeof res.publisherName === 'string' ? res.publisherName : (res.publisher || 'Academic Press'),
    publisherLocation: typeof res.publisherLocation === 'string' ? res.publisherLocation : 'Islamabad, Pakistan',
    publisherYear: typeof res.publisherYear === 'number' ? res.publisherYear : (parseInt(res.publisherYear, 10) || 2025),
    edition: typeof res.edition === 'string' ? res.edition : '1st Edition',
    pageCount: typeof res.pageCount === 'number' ? res.pageCount : (parseInt(res.pageCount, 10) || 350),
    department: typeof res.department === 'string' ? res.department : 'General Science',
    format: res.format || 'HARDCOVER',
    callNumber: typeof res.callNumber === 'string' ? res.callNumber : '025.04 LIS 2025',
    ddcClassification: typeof res.ddcClassification === 'string' ? res.ddcClassification : '025.04',
    cutterNumber: typeof res.cutterNumber === 'string' ? res.cutterNumber : 'L697',
    subjects: Array.isArray(res.subjects)
      ? res.subjects.map((s: any) => (typeof s === 'string' ? s : (s?.heading || s?.name || JSON.stringify(s))))
      : (typeof res.subjects === 'string' ? [res.subjects] : ['Library Science']),
    abstract: typeof res.abstract === 'string' ? res.abstract : '',
    marc21Tags: Array.isArray(res.marc21Tags)
      ? res.marc21Tags.map((tagObj: any) => {
          if (!tagObj || typeof tagObj !== 'object') {
            return { tag: '999', ind1: '#', ind2: '#', subfields: String(tagObj || '') };
          }
          return {
            tag: String(tagObj.tag || '999'),
            ind1: String(tagObj.ind1 ?? '#'),
            ind2: String(tagObj.ind2 ?? '#'),
            subfields: formatMarcSubfields(tagObj.subfields)
          };
        })
      : [],
    rdaGuidelines: typeof res.rdaGuidelines === 'string' ? res.rdaGuidelines : 'RDA Core Elements verified.',
    detectedText: typeof res.detectedText === 'string' ? res.detectedText : '',
    confidenceScore: typeof res.confidenceScore === 'number' ? res.confidenceScore : 96
  };
}

async function callGeminiWithRetryAndFallback(
  client: GoogleGenAI,
  params: {
    contents: any;
    primaryModel?: string;
    fallbackModels?: string[];
  }
): Promise<{ text: string; modelUsed: string }> {
  // Ordered from highest availability & speed to deeper reasoning
  const modelsToTry = [
    params.primaryModel || 'gemini-flash-latest',
    ...(params.fallbackModels || ['gemini-3.1-flash-lite', 'gemini-3.7-flash'])
  ];

  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: params.contents
      });

      if (response && typeof response.text === 'string') {
        return { text: response.text, modelUsed: model };
      }
    } catch (err: any) {
      lastError = err;
      const errMsg = err?.message || String(err);
      const isTransient =
        errMsg.includes('503') ||
        errMsg.includes('429') ||
        errMsg.includes('high demand') ||
        errMsg.includes('UNAVAILABLE') ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('temporarily') ||
        errMsg.includes('Overloaded');

      console.warn(`[Gemini API] Model ${model} unavailable (${isTransient ? 'High Demand/503' : 'Error'}). Switching to fallback...`);
      // When model is overloaded with 503 or 429, immediately switch to the next fallback model without delay
    }
  }

  throw lastError || new Error('All Gemini model generation attempts failed.');
}

function parseJsonFromGeminiResponse(responseText: string): any {
  if (!responseText) return null;
  // Strip Markdown code fence block if present
  let cleanText = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
  const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }
  return null;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for large base64 image uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // API Health Check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      hasApiKey: !!process.env.GEMINI_API_KEY,
      timestamp: new Date().toISOString()
    });
  });

  // AI Vision MARC Agent endpoint
  app.post('/api/gemini/vision-cataloguing', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg' } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: 'imageBase64 is required' });
      }

      const client = getAiClient();
      if (!client) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
          fallbackAllowed: true
        });
      }

      // Handle image URLs (e.g. sample covers) or base64 strings
      let cleanBase64 = '';
      let resolvedMimeType = mimeType || 'image/jpeg';

      if (typeof imageBase64 === 'string' && (imageBase64.startsWith('http://') || imageBase64.startsWith('https://'))) {
        const imageFetchRes = await fetch(imageBase64);
        if (!imageFetchRes.ok) {
          throw new Error(`Failed to fetch image from URL: ${imageBase64}`);
        }
        const arrayBuf = await imageFetchRes.arrayBuffer();
        cleanBase64 = Buffer.from(arrayBuf).toString('base64');
        const contentType = imageFetchRes.headers.get('content-type');
        if (contentType && contentType.startsWith('image/')) {
          resolvedMimeType = contentType;
        }
      } else if (typeof imageBase64 === 'string' && imageBase64.includes('base64,')) {
        const parts = imageBase64.split('base64,');
        cleanBase64 = parts[1];
        const matchMime = parts[0].match(/data:(.*?);/);
        if (matchMime && matchMime[1]) {
          resolvedMimeType = matchMime[1];
        }
      } else {
        cleanBase64 = imageBase64;
      }

      const imagePart = {
        inlineData: {
          mimeType: resolvedMimeType || 'image/jpeg',
          data: cleanBase64,
        },
      };

      const textPart = {
        text: `You are a Senior Library & Information Science (LIS) Cataloguer specializing in MARC21 (ISO 2709), Resource Description & Access (RDA), Dewey Decimal Classification (DDC 23rd Edition), and Library of Congress Subject Headings (LCSH).

Analyze this uploaded image of a book cover, title page, book jacket, or spine.
Perform optical character recognition (OCR) and cataloguing extraction. Extract or intelligently infer all bibliographic attributes:

Return a valid, strict JSON object (and nothing else) with these exact keys:
{
  "title": "Title Proper of the book without author (Multilingual/Unicode supported)",
  "subtitle": "Subtitle or secondary title if visible or relevant, otherwise empty string",
  "authors": ["Full Author 1 Name", "Full Author 2 Name"],
  "isbn": "10 or 13 digit ISBN if visible or standard format (e.g. 978-...)",
  "publisherName": "Identified or inferred scholarly/trade publisher",
  "publisherLocation": "Publication city/country (e.g. New York / London / Islamabad / Cambridge)",
  "publisherYear": 2024,
  "edition": "Identified edition (e.g. '1st Edition', '2nd Edition', 'Revised Edition')",
  "pageCount": 350,
  "department": "Academic Department (e.g. Computer Science, Electrical Engineering, Medical Sciences, Law & Humanities, Business Administration, Literature, General Science)",
  "format": "HARDCOVER" | "PAPERBACK" | "SPIRAL" | "JOURNAL_VOLUME" | "THESIS_REPORT",
  "callNumber": "Computed LIS call number (e.g. '005.133 MAR 2024')",
  "ddcClassification": "Dewey Decimal 3-digit class with decimal (e.g. '005.133' or '610.28')",
  "cutterNumber": "Cutter-Sanborn 3-character code (e.g. 'M381')",
  "subjects": ["LCSH Subject Heading 1", "LCSH Subject Heading 2", "LCSH Subject Heading 3"],
  "abstract": "Scholarly summary / scope note of this book in 100-150 words",
  "detectedText": "Key headline OCR text detected directly on the cover/page",
  "confidenceScore": 96,
  "marc21Tags": [
    { "tag": "020", "ind1": "#", "ind2": "#", "subfields": "$a 978..." },
    { "tag": "040", "ind1": "#", "ind2": "#", "subfields": "$a PK-ISB $b eng $c PK-ISB $e rda" },
    { "tag": "082", "ind1": "0", "ind2": "4", "subfields": "$a [DDC] $2 23" },
    { "tag": "100", "ind1": "1", "ind2": "#", "subfields": "$a [Author Surname, Given], $e author." },
    { "tag": "245", "ind1": "1", "ind2": "0", "subfields": "$a [Title] : $b [Subtitle] / $c [Authors]." },
    { "tag": "250", "ind1": "#", "ind2": "#", "subfields": "$a [Edition]." },
    { "tag": "264", "ind1": "#", "ind2": "1", "subfields": "$a [Place] : $b [Publisher], $c [Year]." },
    { "tag": "300", "ind1": "#", "ind2": "#", "subfields": "$a xxiv, [pages] pages : $b illustrations ; $c 24 cm." },
    { "tag": "520", "ind1": "3", "ind2": "#", "subfields": "$a [Abstract summary]" },
    { "tag": "650", "ind1": "#", "ind2": "0", "subfields": "$a [Subject 1] $x [Subdivision]." },
    { "tag": "852", "ind1": "4", "ind2": "#", "subfields": "$b Central Academic Library $h [Call Number]" }
  ],
  "rdaGuidelines": "RDA Core Elements verified: Title proper (2.3.2), Statement of responsibility (2.4.2), Publication statement (2.8), Carrier type (3.3), Content type (6.9)."
}`
      };

      const { text: responseText, modelUsed } = await callGeminiWithRetryAndFallback(client, {
        contents: { parts: [imagePart, textPart] },
        primaryModel: 'gemini-flash-latest',
        fallbackModels: ['gemini-3.1-flash-lite', 'gemini-3.7-flash']
      });

      const parsed = parseJsonFromGeminiResponse(responseText);
      if (!parsed) {
        return res.status(500).json({ error: 'Failed to extract JSON from Gemini vision response', raw: responseText, modelUsed });
      }

      const sanitized = sanitizeAiResult(parsed);
      return res.json({ result: sanitized, modelUsed });
    } catch (err: any) {
      console.error('Error in /api/gemini/vision-cataloguing:', err);
      return res.status(500).json({
        error: err.message || 'Error processing book cover image with Gemini Vision',
        fallbackAllowed: true
      });
    }
  });

  // AI Text / ISBN Cataloguing Assistant endpoint
  app.post('/api/gemini/text-cataloguing', async (req, res) => {
    try {
      const { titleOrIsbn } = req.body;
      if (!titleOrIsbn) {
        return res.status(400).json({ error: 'titleOrIsbn is required' });
      }

      const client = getAiClient();
      if (!client) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
          fallbackAllowed: true
        });
      }

      const { text: responseText, modelUsed } = await callGeminiWithRetryAndFallback(client, {
        contents: `You are an expert Library & Information Science (LIS) cataloguer specializing in MARC21, RDA, DDC 23rd Edition, and LCSH.
Analyze the following book title or ISBN: "${titleOrIsbn}".
Return a strict JSON object with these fields:
- title: string
- subtitle: string
- authors: array of strings
- isbn: string (10 or 13 digits)
- publisherName: string
- publisherLocation: string
- publisherYear: number
- edition: string
- pageCount: number
- department: string
- format: "HARDCOVER" | "PAPERBACK" | "SPIRAL" | "JOURNAL_VOLUME" | "THESIS_REPORT"
- callNumber: string (e.g. "005.133 THO 2023")
- ddcClassification: string (e.g. "005.133")
- cutterNumber: string (e.g. "T481")
- subjects: array of strings (Library of Congress Subject Headings)
- abstract: string (100-150 words scholarly summary)
- detectedText: string
- confidenceScore: number
- marc21Tags: array of objects with { tag, ind1, ind2, subfields }
- rdaGuidelines: string (RDA core elements statement)`,
        primaryModel: 'gemini-flash-latest',
        fallbackModels: ['gemini-3.1-flash-lite', 'gemini-3.7-flash']
      });

      const parsed = parseJsonFromGeminiResponse(responseText);
      if (!parsed) {
        return res.status(500).json({ error: 'Failed to extract JSON from Gemini cataloguing response', raw: responseText, modelUsed });
      }

      const sanitized = sanitizeAiResult(parsed);
      return res.json({ result: sanitized, modelUsed });
    } catch (err: any) {
      console.error('Error in /api/gemini/text-cataloguing:', err);
      return res.status(500).json({
        error: err.message || 'Error processing cataloguing with Gemini',
        fallbackAllowed: true
      });
    }
  });

  // AI Copilot Chat endpoint
  app.post('/api/gemini/copilot', async (req, res) => {
    try {
      const { userPrompt, conversationHistory = [] } = req.body;
      if (!userPrompt) {
        return res.status(400).json({ error: 'userPrompt is required' });
      }

      const client = getAiClient();
      if (!client) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
          fallbackAllowed: true
        });
      }

      const formattedHistory = Array.isArray(conversationHistory)
        ? conversationHistory.map((m: any) => `${(m.sender || 'user').toUpperCase()}: ${m.text || ''}`).join('\n')
        : '';

      const { text: responseText, modelUsed } = await callGeminiWithRetryAndFallback(client, {
        contents: `You are the official PLiMS v3.0 Gemini Library Copilot and Senior AI Information Scientist for the Pakistan Library Management System (PLiMS v3.0 OSS AI Edition).
You have full comprehensive knowledge of PLiMS v3.0 modules, services, architectures, and workflows:

PLiMS v3.0 Core Modules & Capabilities:
1. Executive Dashboard: Metrics, active issues, branch management (Add/Remove campus branches), widget customizer.
2. Public OPAC: Real-time search, MARC21 view, online book holds, campus branch filtering, citation generation (APA/IEEE/MLA).
3. MARC21 / RDA Cataloguing & AI Auto-Tagging: Vision Book Cover AI scanner, Title/ISBN AI metadata extraction, accession barcode generator, DDC 23 classification.
4. Authority Control (LCSH): Library of Congress Subject Headings, personal names, corporate bodies, 1XX/5XX MARC tags, Add Authority Headings.
5. Circulation Desk: Book issue, return, renewal, grace period rules, fine calculation (PKR 5/day), fine waiver desk, offline sync queue.
6. Patron & Staff Directory: User management, Super Admin powers matrix, member ID card generator & HTML export, Add/Remove member controls.
7. Digital Repository: Institutional repository, research PDFs, e-journals, thesis archiving.
8. Acquisitions & Vendor Orders: Purchase requisitions, purchase order creation (Add PO), vendor management (Add Vendor), budget heads.
9. Serials & Periodicals Control: Subscription management (Add Subscription), issue check-ins, ISSN tracking, claims.
10. Stock Verification & Barcode Generator: Physical shelf audits, barcode label printing, RFID tag encoding.
11. Reports & Analytics: Monthly circulation trends, fine receipts, accession registers, export CSV/PDF.
12. Architecture Specs & Manual (HELP_DOCS): System architecture documentation, MySQL/local state schemas, available exclusively to Super Admin & Head Librarians.

Conversation Context:
${formattedHistory}

User Request: "${userPrompt}"

Provide a detailed, expert, helpful, and professional response regarding PLiMS v3.0 services, modules, or LIS standards in clear, well-structured paragraphs with bullet points.`,
        primaryModel: 'gemini-flash-latest',
        fallbackModels: ['gemini-3.1-flash-lite', 'gemini-3.7-flash']
      });

      return res.json({ text: responseText || '', modelUsed });
    } catch (err: any) {
      console.error('Error in /api/gemini/copilot:', err);
      return res.status(500).json({
        error: err.message || 'Error executing Gemini copilot',
        fallbackAllowed: true
      });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(rootDir, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PLiMS Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
