import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS = [
  'Mangal Dosh Puja price & duration?',
  'How does online video puja work?',
  'Upcoming festivals in Ujjain',
];

export function PujaChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Namaste. Ask me about Ujjain pujas, verified prices, online vs offline participation, or upcoming muhurat dates in English, Hindi, or Hinglish.',
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function sendQuestion(textToSend?: string) {
    const q = (textToSend ?? input).trim();
    if (!q || loading) return;
    setInput('');
    const nextHistory = [...messages, { role: 'user' as const, text: q }];
    setMessages(nextHistory);
    setLoading(true);
    try {
      const res = await apiRequest<{ reply: string }>('/api/v1/chatbot', {
        method: 'POST',
        body: JSON.stringify({
          message: q,
          history: messages.slice(-6),
        }),
      });
      setMessages([...nextHistory, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Sorry, the guide is temporarily unavailable. Please reach our support desk via /contact.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Puja Guide assistant"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2 p-3 sm:px-4 sm:py-3 rounded-full bg-[#6E1D31] hover:bg-[#571626] text-white text-sm font-medium shadow-lg transition-transform duration-150 hover:-translate-y-0.5"
        >
          <MessageCircle className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="hidden sm:inline whitespace-nowrap">Puja Guide</span>
        </button>
      )}

      {open && (
        <aside
          aria-label="Puja Guide Assistant"
          className="fixed bottom-5 right-5 z-50 w-[340px] sm:w-[380px] max-w-[calc(100vw-2rem)] h-[500px] max-h-[calc(100vh-5rem)] bg-white border border-[#E4DCCD] rounded-lg shadow-xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#6E1D31] text-white flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold leading-tight">Puja Guide</h3>
              <p className="text-[11px] text-[#EDE6DA]/85">English · हिन्दी · Hinglish</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Puja Guide"
              className="p-1.5 rounded hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FDFBF7]">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`text-sm leading-relaxed whitespace-pre-wrap rounded-md px-3.5 py-2.5 ${
                  m.role === 'user'
                    ? 'bg-[#C2560A] text-white ml-8'
                    : 'bg-white border border-[#E4DCCD] text-[#221F1D] mr-6'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="bg-white border border-[#E4DCCD] text-[#5F564D] text-xs px-3.5 py-2.5 rounded-md mr-12">
                Consulting catalog...
              </div>
            )}
            {messages.length === 1 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-xs text-[#5F564D]">Quick questions:</p>
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="w-full text-left text-xs px-3 py-2 bg-white hover:bg-[#F4EFE6] border border-[#E4DCCD] rounded-md text-[#221F1D] transition-colors flex items-center justify-between gap-2"
                  >
                    <span>{q}</span>
                    <ArrowRight className="w-3 h-3 text-[#C2560A] shrink-0" />
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-[#E4DCCD] bg-white p-3 space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion();
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="chatbot-input" className="sr-only">Ask a question</label>
              <input
                id="chatbot-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about any puja or booking..."
                className="flex-1 text-sm px-3 py-2 border border-[#E4DCCD] rounded-md bg-[#FDFBF7] focus:outline-none focus:border-[#C2560A]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="p-2.5 bg-[#C2560A] hover:bg-[#A64706] disabled:opacity-40 text-white rounded-md transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="flex items-center justify-between text-[11px] text-[#5F564D]">
              <span>Grounded in live catalog pricing</span>
              <Link to="/contact" onClick={() => setOpen(false)} className="text-[#6E1D31] hover:underline">
                Human support
              </Link>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
