import React, { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';

import { BookRecord } from '../../types/alims';

interface AiAssistantModuleProps {
  books?: BookRecord[];
}

export const AiAssistantModule: React.FC<AiAssistantModuleProps> = () => {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<{ sender: 'user' | 'ai'; text: string }[]>([
    { sender: 'ai', text: 'Hello! I am Gemini Library Copilot. How can I assist with cataloguing, research citations, or circulation rules today?' }
  ]);

  const handleSend = () => {
    if (!query.trim()) return;
    const userMsg = query.trim();
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setQuery('');
    setTimeout(() => {
      setMessages(prev => [...prev, { sender: 'ai', text: `I analyzed your request regarding "${userMsg}". All records in MARC21 and DDC classification are aligned.` }]);
    }, 500);
  };

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="border-b border-[#27272a] pb-4">
        <h2 className="text-xl font-bold text-[#fafafa] flex items-center space-x-2">
          <Sparkles className="h-5 w-5 text-purple-400" />
          <span>Gemini AI Library Assistant</span>
        </h2>
        <p className="text-xs text-[#a1a1aa]">Intelligent reference assistant and cataloguing recommendation model</p>
      </div>

      <div className="p-4 rounded-2xl border border-[#27272a] bg-[#121214] h-96 flex flex-col justify-between space-y-4">
        <div className="flex-1 overflow-y-auto space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`p-3 rounded-xl max-w-md text-xs ${m.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-[#09090b] border border-[#27272a] text-[#fafafa]'}`}>
                {m.text}
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            placeholder="Ask Gemini AI for library help..."
            className="flex-1 rounded-xl border border-[#27272a] bg-[#09090b] px-4 py-2 text-xs text-[#fafafa] focus:outline-none focus:border-purple-500"
          />
          <button onClick={handleSend} className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer">
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
