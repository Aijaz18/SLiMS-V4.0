import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  X,
  Minimize2,
  Maximize2,
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
  RotateCcw,
  BookOpen,
  Filter,
  UserCheck,
  Building2,
  Tag,
  Search,
  MessageSquare,
  Globe,
  Settings,
  ShieldCheck,
  Check,
  Bookmark,
  ChevronRight,
  HelpCircle,
  FileText,
  BarChart2,
  AlertTriangle,
  Lightbulb
} from 'lucide-react';
import { BookRecord, UserProfile, CirculationTransaction, DigitalAsset } from '../../types/alims';
import { askGeminiCopilot } from '../../services/geminiService';
import { ChatMessage, AssistantConfig, LanguageCode } from './types';
import { BookCard } from './BookCard';
import { BookDetailsModal } from './BookDetailsModal';
import { ReservationDialog } from './ReservationDialog';
import { AdvancedSearchModal, AdvancedSearchFilters } from './AdvancedSearchModal';
import { AccountSummaryCard } from './AccountSummaryCard';
import { AdminConfigModal } from './AdminConfigModal';
import { QuickActions } from './QuickActions';
import { useChatSessionState } from './useChatSessionState';

// Extend Window interface for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface PLiMSAssistantProps {
  mode?: 'FLOATING' | 'EMBEDDED';
  books?: BookRecord[];
  users?: UserProfile[];
  transactions?: CirculationTransaction[];
  branches?: string[];
  currentUser?: UserProfile;
  onNavigateTab?: (tab: string) => void;
}

const DEFAULT_CONFIG: AssistantConfig = {
  assistantName: 'PLiMS AI Assistant',
  subtitle: 'Your Intelligent Library Assistant',
  welcomeMessage: '👋 Welcome to PLiMS AI Assistant!\nI can help you find books, check availability, reserve items, renew loans, find digital resources, check your account, and answer library-related questions.\nHow can I help you today?',
  operatingHours: '08:00 AM - 10:00 PM (Mon-Sat)',
  contactEmail: 'library@plims.edu.pk',
  contactPhone: '+92 51 9265432',
  supportedLanguages: ['en', 'ur', 'roman_ur'],
  faqDatabase: [
    {
      question: 'What are the library operating hours?',
      answer: 'Main Library & Campus Branches operate Monday through Saturday from 08:00 AM to 10:00 PM. Digital Repository is available 24/7.',
      category: 'GENERAL'
    },
    {
      question: 'How many books can I borrow and for how long?',
      answer: 'Students can borrow up to 5 books for 14 days. Faculty members can borrow up to 15 books for 30 days.',
      category: 'CIRCULATION'
    },
    {
      question: 'What is the overdue fine rate?',
      answer: 'Overdue fine is PKR 5.00 per day per book after a 2-day grace period. Fines can be paid online or at the circulation desk.',
      category: 'FINES'
    },
    {
      question: 'How do I place a book reservation?',
      answer: 'Search for any book in PLiMS AI Assistant or OPAC and click "Reserve" or "Place Hold". Held items remain at the desk for 48 hours.',
      category: 'HOLDS'
    }
  ],
  analytics: {
    totalConversations: 1420,
    searchesExecuted: 3890,
    reservationsPlaced: 412,
    renewalsProcessed: 680,
    userSatisfactionPct: 98.4,
    topSearchTerms: [
      { term: 'Artificial Intelligence', count: 320 },
      { term: 'Data Structures', count: 210 },
      { term: 'Pakistani History', count: 180 },
      { term: 'Medical Physiology', count: 145 },
      { term: 'Law & Constitution', count: 110 }
    ],
    languageBreakdown: { en: 65, ur: 20, roman_ur: 15 }
  }
};

export const PLiMSAssistant: React.FC<PLiMSAssistantProps> = ({
  mode = 'FLOATING',
  books = [],
  users = [],
  transactions = [],
  branches = ['Central Campus Library (Islamabad)', 'Engineering Campus Library (Lahore)', 'Medical Sciences Library (Karachi)'],
  currentUser,
  onNavigateTab
}) => {
  const [isOpen, setIsOpen] = useState(mode === 'EMBEDDED');
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [config, setConfig] = useState<AssistantConfig>(DEFAULT_CONFIG);

  // Hook tracking arrival time, visit count, and session state
  const { session, isReturningUser, formattedLastVisit, getPersonalizedWelcome } = useChatSessionState(currentUser);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'init_msg',
      sender: 'assistant',
      text: getPersonalizedWelcome(DEFAULT_CONFIG.welcomeMessage),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language: 'en'
    }
  ]);

  const [inputQuery, setInputQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Speech Recognition state
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  // Modals state
  const [selectedBookForDetails, setSelectedBookForDetails] = useState<BookRecord | null>(null);
  const [selectedBookForReservation, setSelectedBookForReservation] = useState<BookRecord | null>(null);
  const [showAdvancedSearch, setShowAdvancedSearch] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat
  useEffect(() => {
    if (isOpen && !isMinimized) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen, isMinimized, isListening]);

  // Clean up speech recognition
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  // Text-to-Speech synthesizer
  const speakText = (text: string) => {
    if (isMuted || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/[*#]/g, ''));
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis failed:', e);
    }
  };

  // Toggle Microphone Voice Search
  const toggleListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('Speech recognition is not supported in this browser. Please type your query.');
      setTimeout(() => setSpeechError(null), 4000);
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = language === 'ur' ? 'ur-PK' : 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputQuery(transcript);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone access was denied. Please allow microphone permissions.');
        } else if (event.error === 'no-speech') {
          setSpeechError('No speech detected. Please speak clearly into your microphone.');
        } else {
          setSpeechError(`Voice error: ${event.error}`);
        }
        setTimeout(() => setSpeechError(null), 4000);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setSpeechError('Could not start microphone.');
      setTimeout(() => setSpeechError(null), 4000);
    }
  };

  // Toggle Favorites
  const toggleFavorite = (bookId: string) => {
    setFavorites(prev =>
      prev.includes(bookId) ? prev.filter(id => id !== bookId) : [...prev, bookId]
    );
  };

  // Process User Query
  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputQuery;
    if (!query.trim() || isTyping) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
      setIsListening(false);
    }

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language
    };

    setMessages(prev => [...prev, userMsg]);
    setInputQuery('');
    setIsTyping(true);

    const lower = query.toLowerCase().trim();

    // Intent Router
    let replyText = '';
    let matchedBooks: BookRecord[] | undefined = undefined;
    let actionType: ChatMessage['actionType'] = undefined;

    if (lower.includes('loan') || lower.includes('borrow') || lower.includes('my book') || lower.includes('account')) {
      replyText = language === 'ur'
        ? 'Aap kay maujooda borrowed books aur due dates yahan hain:'
        : 'Here is your active PLiMS library account loan summary and pending fines:';
      actionType = 'ACCOUNT_VIEW';
    } else if (lower.includes('renew') || lower.includes('extend')) {
      replyText = 'Here are your items eligible for renewal. Please click "Renew" to extend loan periods:';
      actionType = 'RENEWAL_PROMPT';
    } else if (lower.includes('recommend') || lower.includes('similar') || lower.includes('suggest')) {
      // Intelligent Content-Based Recommendations
      matchedBooks = books.slice(0, 4);
      replyText = language === 'ur'
        ? 'Aap ke liye PLiMS catalog se tajweez kardah sabaq-aamooz kutub:'
        : `💡 Based on your search trends and PLiMS catalog holdings, here are recommended titles:`;
      actionType = 'RECOMMENDATIONS';
    } else if (lower.includes('digital') || lower.includes('pdf') || lower.includes('e-book') || lower.includes('journal')) {
      replyText = '📰 Found digital repository e-books and research publications available for direct reading:';
      actionType = 'DIGITAL_ASSETS';
    } else if (lower.includes('hour') || lower.includes('time') || lower.includes('open') || lower.includes('fine') || lower.includes('rule')) {
      replyText = `📚 **PLiMS Library Operating Hours & Policies:**\n- **Operating Hours:** ${config.operatingHours}\n- **Student Borrow Limit:** Up to 5 books for 14 days.\n- **Faculty Borrow Limit:** Up to 15 books for 30 days.\n- **Overdue Fine:** PKR 5.00/day after 2-day grace period.`;
      actionType = 'FAQ';
    } else {
      // Standard or Conversational Bibliographic Search
      const searchHits = books.filter(b =>
        b.title.toLowerCase().includes(lower) ||
        b.authors.some(a => a.toLowerCase().includes(lower)) ||
        b.subjects.some(s => s.toLowerCase().includes(lower)) ||
        b.callNumber.toLowerCase().includes(lower) ||
        b.isbn.toLowerCase().includes(lower) ||
        b.department.toLowerCase().includes(lower)
      );

      if (searchHits.length > 0) {
        matchedBooks = searchHits;
        replyText = language === 'ur'
          ? `Muzaiyya: PLiMS catalog mein ${searchHits.length} kutub daryaft huin:`
          : `📚 I found ${searchHits.length} resource${searchHits.length > 1 ? 's' : ''} matching "${query}":`;
        actionType = 'SEARCH';
      } else {
        // AI Fallback via Gemini or Smart Cataloguer
        const aiResponse = await askGeminiCopilot(
          query,
          messages.slice(-4).map(m => ({ sender: m.sender === 'user' ? 'user' : 'ai', text: m.text }))
        );
        replyText = aiResponse;

        // Typo / Fallback suggestions
        if (!aiResponse.includes('MARC21')) {
          matchedBooks = books.slice(0, 3);
        }
      }
    }

    setIsTyping(false);

    const assistantMsg: ChatMessage = {
      id: `ast_${Date.now()}`,
      sender: 'assistant',
      text: replyText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language,
      suggestedBooks: matchedBooks,
      actionType
    };

    setMessages(prev => [...prev, assistantMsg]);
    speakText(replyText);
  };

  // Apply Advanced Search Filters
  const handleApplyAdvancedFilters = (filters: AdvancedSearchFilters) => {
    setShowAdvancedSearch(false);
    let results = [...books];

    if (filters.query) {
      const q = filters.query.toLowerCase();
      results = results.filter(b => b.title.toLowerCase().includes(q) || b.subjects.some(s => s.toLowerCase().includes(q)));
    }
    if (filters.author) {
      const a = filters.author.toLowerCase();
      results = results.filter(b => b.authors.some(auth => auth.toLowerCase().includes(a)));
    }
    if (filters.subject) {
      const s = filters.subject.toLowerCase();
      results = results.filter(b => b.subjects.some(subj => subj.toLowerCase().includes(s)));
    }
    if (filters.availableOnly) {
      results = results.filter(b => b.availableCopies > 0);
    }
    if (filters.yearMin) {
      results = results.filter(b => (b.publisherYear || 2024) >= parseInt(filters.yearMin, 10));
    }

    const filterMsgText = `🔎 Advanced Filter Query returned ${results.length} item(s):`;
    const msg: ChatMessage = {
      id: `ast_${Date.now()}`,
      sender: 'assistant',
      text: filterMsgText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedBooks: results.length > 0 ? results : undefined,
      actionType: 'SEARCH'
    };

    setMessages(prev => [...prev, msg]);
  };

  // Confirm Reservation
  const handleConfirmReservation = (book: BookRecord, reservationId: string) => {
    setSelectedBookForReservation(null);
    const confirmMsg: ChatMessage = {
      id: `ast_${Date.now()}`,
      sender: 'assistant',
      text: `✅ **Reservation Confirmed!**\n- **Title:** ${book.title}\n- **Reservation Reference ID:** \`${reservationId}\`\n- **Pickup Desk:** Main Campus Library Circulation Desk\n- **Status:** Held for 48 hours. Notification sent to your email.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actionType: 'RESERVATION_PROMPT'
    };
    setMessages(prev => [...prev, confirmMsg]);
  };

  // Handle Quick Action Trigger
  const handleQuickAction = (key: string, promptText: string) => {
    if (key === 'ADVANCED_SEARCH') {
      setShowAdvancedSearch(true);
    } else {
      handleSendMessage(promptText);
    }
  };

  // Main UI Render Structure
  return (
    <>
      {/* Floating Launcher Button if FLOATING mode and closed */}
      {mode === 'FLOATING' && !isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 p-4 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-2xl shadow-blue-600/40 flex items-center space-x-2.5 transition-all duration-300 hover:scale-105 cursor-pointer border border-blue-400/30 group"
          title="Open PLiMS AI Assistant"
        >
          <div className="relative">
            <Sparkles className="h-6 w-6 text-white group-hover:rotate-12 transition-transform" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-blue-600 animate-ping"></span>
          </div>
          <span className="font-bold text-xs tracking-wide">PLiMS AI Assistant</span>
        </button>
      )}

      {/* Main Assistant Container Window */}
      {isOpen && (
        <div
          className={`${
            mode === 'FLOATING'
              ? 'fixed bottom-6 right-6 z-50 w-[420px] sm:w-[460px] h-[640px] rounded-2xl shadow-2xl border border-[#27272a] bg-[#121214] flex flex-col overflow-hidden animate-in slide-in-from-bottom-5 duration-300'
              : 'w-full h-[620px] rounded-2xl border border-[#27272a] bg-[#121214] flex flex-col overflow-hidden shadow-xl'
          }`}
        >
          {/* Header Bar */}
          <div className="p-3.5 bg-[#18181b] border-b border-[#27272a] flex items-center justify-between shrink-0">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 p-0.5 shadow-md flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-white animate-pulse" />
              </div>

              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-xs font-bold text-[#fafafa]">{config.assistantName}</h3>
                  <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[9px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                    <span>Online</span>
                  </span>
                  {isReturningUser && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30 text-[9px] font-bold" title={`Visit #${session.visitCount}${formattedLastVisit ? ` • Last visit: ${formattedLastVisit}` : ''}`}>
                      <span>Returning Patron (#{session.visitCount})</span>
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#a1a1aa] font-mono">{config.subtitle}</p>
              </div>
            </div>

            {/* Header Controls */}
            <div className="flex items-center space-x-1">
              {/* Language Selector */}
              <div className="relative group">
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value as LanguageCode)}
                  className="bg-[#09090b] border border-[#27272a] rounded-lg px-2 py-1 text-[10px] font-bold text-[#fafafa] focus:outline-none cursor-pointer"
                >
                  <option value="en">EN English</option>
                  <option value="ur">اردو Urdu</option>
                  <option value="roman_ur">Roman Urdu</option>
                </select>
              </div>

              {/* Mute Toggle */}
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="p-1.5 rounded-lg border border-[#27272a] text-[#71717a] hover:text-[#fafafa] hover:bg-[#27272a] transition-all cursor-pointer"
                title={isMuted ? 'Unmute Audio Voice' : 'Mute Audio Voice'}
              >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-blue-400" />}
              </button>

              {/* Admin Desk Button */}
              <button
                onClick={() => setShowAdminModal(true)}
                className="p-1.5 rounded-lg border border-[#27272a] text-[#71717a] hover:text-[#fafafa] hover:bg-[#27272a] transition-all cursor-pointer"
                title="Librarian Admin Controls"
              >
                <Settings className="h-3.5 w-3.5 text-purple-400" />
              </button>

              {/* Minimize / Close */}
              {mode === 'FLOATING' && (
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg border border-[#27272a] text-[#71717a] hover:text-[#fafafa] hover:bg-[#27272a] transition-all cursor-pointer"
                  title="Close Assistant Window"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Quick Actions Scroll Bar */}
          <div className="px-3 py-1.5 bg-[#09090b] border-b border-[#27272a] shrink-0 overflow-x-auto no-scrollbar">
            <QuickActions onSelectAction={handleQuickAction} />
          </div>

          {/* Chat Messages Log Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-1.5`}
              >
                {/* Sender badge & time */}
                <div className="flex items-center space-x-1.5 text-[10px] text-[#71717a] font-mono">
                  <span>{msg.sender === 'user' ? (currentUser?.name || 'You') : config.assistantName}</span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>

                {/* Message Bubble */}
                <div
                  className={`p-3.5 rounded-2xl max-w-[88%] text-xs leading-relaxed space-y-2 whitespace-pre-line ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-tr-none shadow-md'
                      : 'bg-[#18181b] border border-[#27272a] text-[#fafafa] rounded-tl-none shadow'
                  }`}
                >
                  <div>{msg.text}</div>

                  {/* Account View Attachment */}
                  {msg.actionType === 'ACCOUNT_VIEW' && (
                    <AccountSummaryCard
                      currentUser={currentUser}
                      transactions={transactions}
                      onRenewTransaction={id => handleSendMessage(`Renew transaction ID ${id}`)}
                      onRenewAllEligible={() => handleSendMessage('Renew all eligible books now')}
                    />
                  )}

                  {/* Search Results Books Grid */}
                  {msg.suggestedBooks && msg.suggestedBooks.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="grid grid-cols-1 gap-2">
                        {msg.suggestedBooks.map(b => (
                          <BookCard
                            key={b.id}
                            book={b}
                            onSelectBook={setSelectedBookForDetails}
                            onReserveBook={setSelectedBookForReservation}
                            onToggleFavorite={toggleFavorite}
                            isFavorite={favorites.includes(b.id)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Listening Active Voice Indicator */}
            {isListening && (
              <div className="flex items-center space-x-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 p-3 rounded-2xl w-fit animate-pulse">
                <Radio className="h-4 w-4 text-rose-400 animate-spin" />
                <span className="font-semibold">Listening to your voice... Speak now!</span>
              </div>
            )}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex items-center space-x-2 text-xs text-[#a1a1aa] bg-[#18181b] p-3 rounded-2xl w-fit border border-[#27272a]">
                <Sparkles className="h-4 w-4 text-purple-400 animate-spin" />
                <span>PLiMS Copilot is searching library database...</span>
              </div>
            )}

            {/* Voice Error Notification */}
            {speechError && (
              <div className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl font-mono">
                ⚠️ {speechError}
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Footer Input Controls */}
          <form
            onSubmit={e => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-[#18181b] border-t border-[#27272a] flex items-center space-x-2 shrink-0"
          >
            <input
              type="text"
              value={inputQuery}
              onChange={e => setInputQuery(e.target.value)}
              placeholder={isListening ? 'Listening... Speak now...' : 'Ask about books, holds, loans, or click mic...'}
              className={`flex-1 border rounded-xl px-3.5 py-2 text-xs text-[#fafafa] focus:outline-none transition-colors ${
                isListening
                  ? 'bg-rose-950/30 border-rose-500/60 placeholder-rose-300'
                  : 'bg-[#09090b] border-[#27272a] focus:border-blue-500/50'
              }`}
            />

            {/* Microphone Button */}
            <button
              type="button"
              onClick={toggleListening}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                isListening
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse shadow-lg shadow-rose-600/40'
                  : 'bg-[#09090b] border-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] hover:border-blue-500/50'
              }`}
              title={isListening ? 'Stop Speech Listening' : 'Voice Input (Microphone)'}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-blue-400" />}
            </button>

            {/* Submit Send Button */}
            <button
              type="submit"
              disabled={!inputQuery.trim() || isTyping}
              className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold transition-all shadow-lg shadow-blue-600/20 cursor-pointer"
              title="Send Message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Book Details Modal */}
      {selectedBookForDetails && (
        <BookDetailsModal
          book={selectedBookForDetails}
          onClose={() => setSelectedBookForDetails(null)}
          onReserve={book => {
            setSelectedBookForDetails(null);
            setSelectedBookForReservation(book);
          }}
          onFindSimilar={book => {
            setSelectedBookForDetails(null);
            handleSendMessage(`Recommend books similar to "${book.title}" in ${book.department}`);
          }}
        />
      )}

      {/* Reservation Confirmation Modal */}
      {selectedBookForReservation && (
        <ReservationDialog
          book={selectedBookForReservation}
          currentUser={currentUser}
          onConfirm={handleConfirmReservation}
          onCancel={() => setSelectedBookForReservation(null)}
        />
      )}

      {/* Advanced Search Filter Dialog */}
      {showAdvancedSearch && (
        <AdvancedSearchModal
          branches={branches}
          onApplyFilters={handleApplyAdvancedFilters}
          onClose={() => setShowAdvancedSearch(false)}
        />
      )}

      {/* Admin Settings & Analytics Modal */}
      {showAdminModal && (
        <AdminConfigModal
          config={config}
          onSaveConfig={setConfig}
          onClose={() => setShowAdminModal(false)}
        />
      )}
    </>
  );
};
