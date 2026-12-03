"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageCircle, MessageSquare, Phone, Send, X } from "lucide-react";
import { getTelLink, siteConfig } from "@/lib/site-config";

type ChatSource = {
  title: string;
  url: string;
};

type ChatMessage =
  | {
      id: string;
      role: "user";
      text: string;
    }
  | {
      id: string;
      role: "bot";
      text: string;
      ai?: boolean;
      sources?: ChatSource[];
      fallback?: {
        phone: string;
        whatsapp?: string;
      };
    };

type ChatApiSuccess =
  | {
      found: true;
      answer: string;
      sources: ChatSource[];
      ai?: boolean;
      aiLimited?: boolean;
    }
  | {
      found: false;
      message: string;
      phone: string;
      whatsapp: string;
    };

const INITIAL_BOT_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "bot",
  text: `Hello! Welcome to ${siteConfig.name}. Ask me about our products, how to use them, or how to install them.`,
};

let messageSeq = 0;
function nextMessageId(prefix: string): string {
  messageSeq += 1;
  return `${prefix}-${messageSeq}`;
}

const QUICK_QUESTIONS = [
  "What products can I see?",
  "What services do you offer?",
  "Where are you located?",
  "How to order?",
  "Who are you?",
];

export default function ChatWidget() {
  const shouldReduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_BOT_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else if (wasOpenRef.current) {
      launcherRef.current?.focus();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView?.({
        behavior: shouldReduceMotion ? "auto" : "smooth",
      });
    }
  }, [isOpen, messages, isLoading, shouldReduceMotion]);

  async function sendQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: nextMessageId("user"),
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: trimmed }),
      });

      if (!response.ok) {
        const errorText =
          response.status === 429
            ? `You've sent several messages quickly. Please wait a minute or call us directly at ${siteConfig.phoneDisplay}.`
            : `Sorry, I couldn't reach our support helper right now. Please call us at ${siteConfig.phoneDisplay}.`;

        setMessages((prev) => [
          ...prev,
          {
            id: nextMessageId("bot-err"),
            role: "bot",
            text: errorText,
            fallback: { phone: siteConfig.phoneDisplay },
          },
        ]);
        return;
      }

      const data = (await response.json()) as ChatApiSuccess;

      if (data.found) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextMessageId("bot"),
            role: "bot",
            text: data.answer,
            ai: Boolean(data.ai),
            sources: data.sources,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: nextMessageId("bot"),
            role: "bot",
            text: data.message,
            fallback: {
              phone: data.phone,
              whatsapp: data.whatsapp,
            },
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId("bot-net"),
          role: "bot",
          text: `Sorry, there was a connection problem. Please call us at ${siteConfig.phoneDisplay} for immediate assistance.`,
          fallback: { phone: siteConfig.phoneDisplay },
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  const askedQuestions = new Set(
    messages
      .filter((msg) => msg.role === "user")
      .map((msg) => msg.text.toLowerCase())
  );
  const remainingQuestions = QUICK_QUESTIONS.filter(
    (q) => !askedQuestions.has(q.toLowerCase())
  );
  const suggestedQuestions = (
    remainingQuestions.length > 0 ? remainingQuestions : QUICK_QUESTIONS
  ).slice(0, 4);
  const showQuickQuestions =
    !isLoading && messages[messages.length - 1]?.role === "bot";

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Greenstar Suppliers Assistant"
            data-lenis-prevent
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
            className="fixed bottom-[164px] sm:bottom-[180px] right-4 sm:right-6 z-50 flex flex-col w-[360px] max-w-[90vw] max-h-[min(65vh,calc(100dvh-196px))] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 bg-green-700 px-4 py-3 text-white shrink-0">
              <div>
                <h2 className="text-sm font-bold leading-tight">
                  {siteConfig.shortName} Assistant
                </h2>
                <p className="text-[11px] text-green-100">
                  Products, usage &amp; installation help
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                className="rounded-lg p-1.5 text-green-100 hover:bg-green-800 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div
              aria-live="polite"
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#fafafa]"
            >
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-green-700 px-3.5 py-2.5 text-sm text-white leading-relaxed">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs leading-relaxed space-y-2.5">
                      <p>{msg.text}</p>

                      {msg.ai && (
                        <p className="text-[11px] text-slate-500">
                          Generated from our website content. Please confirm details with us.
                        </p>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <ul className="space-y-1 pt-1 border-t border-slate-100">
                          {msg.sources.map((source) => (
                            <li key={source.url}>
                              <Link
                                href={source.url}
                                className="text-xs font-semibold text-green-700 hover:text-green-800 underline underline-offset-2"
                              >
                                Learn more: {source.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.fallback && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <a
                            href={getTelLink(msg.fallback.phone)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-green-700 hover:bg-green-800 text-white transition-colors"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            Call us
                          </a>
                          {msg.fallback.whatsapp && (
                            <a
                              href={msg.fallback.whatsapp}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#25D366] hover:bg-[#1fb855] text-white transition-colors"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp us
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {showQuickQuestions && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-medium text-slate-500">
                    Quick questions:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendQuestion(q)}
                        className="rounded-full border border-green-200 bg-white px-3 py-1.5 text-xs font-medium text-green-800 hover:bg-green-50 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-500 shadow-xs">
                    Typing…
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={300}
                placeholder="Ask a question..."
                aria-label="Ask a question"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-green-700 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || input.trim().length === 0}
                aria-label="Send message"
                className="inline-flex items-center justify-center rounded-xl bg-green-700 hover:bg-green-800 disabled:opacity-50 disabled:pointer-events-none px-3.5 py-2 text-sm font-semibold text-white transition-colors"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-right Launcher Button (below WhatsApp button) */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close support chat" : "Open support chat"}
        aria-expanded={isOpen}
        className="interactive fixed bottom-6 sm:bottom-8 right-5 sm:right-6 z-50 flex items-center justify-center bg-green-700 hover:bg-green-800 text-white w-14 h-14 rounded-full shadow-lg shadow-green-900/20 transition-all hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageSquare className="h-6 w-6" />
        )}
      </button>
    </>
  );
}
