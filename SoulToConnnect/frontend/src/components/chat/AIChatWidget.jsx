import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { Bot, Loader2, Send, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const AIChatWidget = () => {
  const { currentUser } = useAuth();
  const reduceMotion = useReducedMotion();
  const messageEndRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => [{
    id: 'welcome',
    role: 'assistant',
    text: `Namaste${currentUser?.name ? ` ${currentUser.name}` : ''}! I’m the Divine AI Agent. I can help you use SoulToConnect, including services, bookings, payments, refunds, and provider features.`,
  }]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (isOpen) messageEndRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [isOpen, messages, reduceMotion]);

  const handleSend = async (event) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || sending) return;

    const userMessage = { id: `user-${Date.now()}`, role: 'user', text: message };
    const history = messages
      .filter((item) => item.id !== 'welcome' && !item.isError)
      .slice(-8)
      .map((item) => ({ role: item.role, content: item.text }));

    setMessages((current) => [...current, userMessage]);
    setInput('');
    setSending(true);

    try {
      const response = await fetch(`${API_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'The Divine AI Agent is unavailable.');

      setMessages((current) => [...current, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        id: `error-${Date.now()}`,
        role: 'assistant',
        text: error.message || 'I could not respond right now. Please try again shortly.',
        isError: true,
      }]);
    } finally {
      setSending(false);
    }
  };

  const panelMotion = reduceMotion
    ? { initial: false, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 12, scale: 0.98 },
      };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Open Divine AI Agent"
        aria-expanded={isOpen}
        className="fixed bottom-5 left-5 z-[9990] grid size-14 place-items-center rounded-full bg-[var(--primary)] text-white shadow-[var(--shadow-lg)] transition hover:-translate-y-0.5 hover:bg-[var(--primary-dark)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.25)] motion-reduce:transform-none motion-reduce:transition-none"
      >
        <Bot size={25} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <Motion.section
            {...panelMotion}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="false"
            aria-label="Divine AI Agent"
            className="fixed inset-x-3 bottom-20 z-[9999] flex h-[min(560px,calc(100vh-7rem))] flex-col overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-lg)] sm:inset-x-auto sm:left-5 sm:w-[380px]"
          >
            <header className="flex items-center justify-between border-b border-[var(--border-soft)] bg-[var(--accent-bg)] px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-white"><Bot size={18} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-extrabold text-[var(--text-heading)]">Divine AI Agent</h2>
                  <p className="text-xs text-[var(--text-muted)]">SoulToConnect product support · AI</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Divine AI Agent"
                className="grid size-9 place-items-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.2)]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--bg-soft)] p-4" aria-live="polite">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[86%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                    message.role === 'user'
                      ? 'rounded-br-md bg-[var(--primary)] text-white'
                      : message.isError
                        ? 'rounded-bl-md border border-red-200 bg-red-50 text-red-700'
                        : 'rounded-bl-md border border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text)]'
                  }`}>{message.text}</div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-muted)]" role="status">
                    <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> Thinking…
                  </div>
                </div>
              )}
              <div ref={messageEndRef} />
            </div>

            <form onSubmit={handleSend} className="border-t border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3">
              <label htmlFor="divine-ai-message" className="sr-only">Ask about SoulToConnect</label>
              <div className="flex items-end gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-1.5 focus-within:border-[var(--accent-border)] focus-within:ring-4 focus-within:ring-[rgba(255,98,0,0.12)]">
                <textarea
                  id="divine-ai-message"
                  rows={1}
                  maxLength={1000}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Ask about services, bookings or payments"
                  className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-5 text-[var(--text)] outline-none placeholder:text-[var(--text-soft)]"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Send message"
                  className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--primary)] text-white transition hover:bg-[var(--primary-dark)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.2)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send size={16} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 px-1 text-[11px] leading-4 text-[var(--text-soft)]">Messages are processed by the configured AI provider. Don’t share passwords, OTPs or payment details. Confirm account status in your dashboard.</p>
            </form>
          </Motion.section>
        )}
      </AnimatePresence>
    </>
  );
};

export default AIChatWidget;
