"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageCircle, MessageSquare, Phone, Send, X } from "lucide-react";
import { products } from "@/lib/products";
import { getTelLink, getWhatsAppLink, siteConfig } from "@/lib/site-config";

type ChatSource = {
  title: string;
  url: string;
};

type AnswerSection = {
  heading: string;
  items: string[];
};

type StructuredAnswer = {
  title: string;
  summary: string;
  sections: AnswerSection[];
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
      kind: "welcome";
      text: string;
    }
  | {
      id: string;
      role: "bot";
      kind: "answer";
      ai: boolean;
      answer: StructuredAnswer;
      sources: ChatSource[];
    }
  | {
      id: string;
      role: "bot";
      kind: "not-found";
      message: string;
      query?: string;
    };

type ChatApiResponse =
  | {
      found: true;
      ai?: boolean;
      aiLimited?: boolean;
      answer: StructuredAnswer;
      sources: ChatSource[];
    }
  | {
      found: false;
      message: string;
      phone: string;
      whatsapp: string;
    };

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "bot",
  kind: "welcome",
  text: `Welcome to ${siteConfig.name}. Ask me about our products, how to use them, or how to install them.`,
};

const PRODUCT_SUGGESTIONS = products.slice(0, 3).map((product) => product.title);

const GENERAL_FOLLOW_UPS = [
  "What products can I see?",
  "What services do you offer?",
  "Where are you located?",
  "How to order?",
];

function getFollowUpQuestions(messages: ChatMessage[]): string[] {
  const lastBot = messages[messages.length - 1];
  if (!lastBot || lastBot.role !== "bot" || lastBot.kind === "welcome") {
    return [];
  }

  const asked = new Set(
    messages
      .filter((msg): msg is Extract<ChatMessage, { role: "user" }> => msg.role === "user")
      .map((msg) => msg.text.toLowerCase())
  );

  const candidates: string[] = [];
  if (lastBot.kind === "answer") {
    const primaryUrl = lastBot.sources[0]?.url ?? "";
    const title = lastBot.answer.title.trim();
    if (primaryUrl.startsWith("/products/") && title) {
      candidates.push(`How to use ${title}?`);
    }
    if (title !== "Automation Products") {
      candidates.push("What products can I see?");
    }
    candidates.push(
      "What services do you offer?",
      "Where are you located?",
      "How to order?"
    );
  } else {
    candidates.push(...GENERAL_FOLLOW_UPS);
  }

  const unique: string[] = [];
  for (const question of candidates) {
    const normalized = question.toLowerCase();
    if (asked.has(normalized)) continue;
    if (unique.some((item) => item.toLowerCase() === normalized)) continue;
    unique.push(question);
    if (unique.length >= 3) break;
  }

  return unique;
}

function createUniqueMessageId(prev: ChatMessage[], prefix: string): string {
  let seq = prev.length;
  while (prev.some((msg) => msg.id === `${prefix}-${seq}`)) {
    seq += 1;
  }
  return `${prefix}-${seq}`;
}

function BotAvatar() {
  return (
    <Image
      src={siteConfig.logo}
      alt={siteConfig.name}
      width={28}
      height={28}
      className="h-7 w-7 rounded-full object-cover border border-slate-200 bg-white shrink-0 mt-0.5"
    />
  );
}

function CardContactFooter({ whatsappMessage }: { whatsappMessage: string }) {
  return (
    <div className="border-t border-slate-200 pt-2.5 space-y-2">
      <p className="text-xs text-slate-600 leading-snug">
        Need help or a quote? Call {siteConfig.phoneDisplay} or WhatsApp us
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={getTelLink()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#15803d] hover:bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          <Phone className="h-3.5 w-3.5 shrink-0" />
          Call
        </a>
        <a
          href={getWhatsAppLink(whatsappMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-green-700 bg-white hover:bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}

export default function ChatWidget() {
  const shouldReduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    INITIAL_WELCOME_MESSAGE,
  ]);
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

    const historyPayload = messages
      .flatMap<{ role: "user" | "assistant"; text: string }>((msg) => {
        if (msg.role === "user") {
          return [{ role: "user" as const, text: msg.text }];
        }
        if (msg.role === "bot" && msg.kind === "answer") {
          return [
            {
              role: "assistant" as const,
              text: `${msg.answer.title}: ${msg.answer.summary}`,
            },
          ];
        }
        return [];
      })
      .slice(-4);

    setMessages((prev) => [
      ...prev,
      {
        id: createUniqueMessageId(prev, "user"),
        role: "user",
        text: trimmed,
      },
    ]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: trimmed,
          ...(historyPayload.length > 0 ? { history: historyPayload } : {}),
        }),
      });

      if (!response.ok) {
        const errorText =
          response.status === 429
            ? `You've sent several messages quickly. Please wait a minute or call us directly at ${siteConfig.phoneDisplay}.`
            : `Sorry, I couldn't reach our support helper right now. Please call us at ${siteConfig.phoneDisplay}.`;

        setMessages((prev) => [
          ...prev,
          {
            id: createUniqueMessageId(prev, "bot-err"),
            role: "bot",
            kind: "not-found",
            message: errorText,
            query: trimmed,
          },
        ]);
        return;
      }

      const data = (await response.json()) as ChatApiResponse;

      if (data.found) {
        setMessages((prev) => [
          ...prev,
          {
            id: createUniqueMessageId(prev, "bot"),
            role: "bot",
            kind: "answer",
            ai: Boolean(data.ai),
            answer: data.answer,
            sources: data.sources,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: createUniqueMessageId(prev, "bot"),
            role: "bot",
            kind: "not-found",
            message: data.message,
            query: trimmed,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: createUniqueMessageId(prev, "bot-net"),
          role: "bot",
          kind: "not-found",
          message: `Sorry, there was a connection problem. Please call us at ${siteConfig.phoneDisplay} for immediate assistance.`,
          query: trimmed,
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

  const hasUserMessage = messages.some((msg) => msg.role === "user");
  const followUpQuestions =
    hasUserMessage && !isLoading ? getFollowUpQuestions(messages) : [];
  const latestUserQuery = [...messages]
    .reverse()
    .find((msg): msg is Extract<ChatMessage, { role: "user" }> => msg.role === "user")
    ?.text;
  const barWhatsappHref = getWhatsAppLink(
    latestUserQuery
      ? `Hello ${siteConfig.name}, I have a question: ${latestUserQuery}`
      : undefined
  );

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label={`${siteConfig.name} Assistant`}
            data-lenis-prevent
            initial={
              shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, y: 12, scale: 0.96 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.18,
              ease: "easeOut",
            }}
            className="fixed bottom-[92px] sm:bottom-[104px] right-4 sm:right-6 z-50 flex flex-col w-[380px] max-w-[90vw] max-h-[min(70vh,calc(100dvh-116px))] rounded-2xl border border-slate-200 bg-white font-sans shadow-2xl overflow-hidden"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between gap-2 bg-[#15803d] px-4 py-3 text-white shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-tight truncate">
                  {siteConfig.name}
                </h2>
                <p className="text-xs text-green-100 leading-tight mt-0.5">
                  Entrance &amp; home automation, Nepal
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={barWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Order on WhatsApp"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#14532d] hover:bg-[#0f3f22] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close chat"
                  className="rounded-lg p-1.5 text-green-100 hover:bg-[#14532d] hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              aria-live="polite"
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5 bg-[#fafafa]"
            >
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#15803d] px-3.5 py-2.5 text-sm text-white leading-relaxed">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                if (msg.kind === "welcome") {
                  return (
                    <div key={msg.id} className="flex items-start gap-2.5">
                      <BotAvatar />
                      <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs leading-relaxed">
                        <p>{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                if (msg.kind === "not-found") {
                  const notFoundWhatsapp = msg.query
                    ? `Hello ${siteConfig.name}, I have a question: ${msg.query}`
                    : siteConfig.whatsappOrderMessage;

                  return (
                    <div key={msg.id} className="flex items-start gap-2.5">
                      <BotAvatar />
                      <div className="flex-1 min-w-0 max-w-[88%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-3.5 text-sm text-slate-800 shadow-xs space-y-3">
                        <p className="leading-relaxed">{msg.message}</p>
                        <CardContactFooter whatsappMessage={notFoundWhatsapp} />
                      </div>
                    </div>
                  );
                }

                const prefillMessage = msg.answer.title
                  ? `Hello ${siteConfig.name}, I would like help or a quote for ${msg.answer.title}.`
                  : siteConfig.whatsappOrderMessage;

                return (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <BotAvatar />
                    <div className="flex-1 min-w-0 max-w-[88%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-3.5 text-sm text-slate-800 shadow-xs space-y-3">
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {msg.answer.title}
                        </h3>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {msg.answer.summary}
                        </p>
                      </div>

                      {msg.answer.sections.length > 0 && (
                        <div className="space-y-2.5">
                          {msg.answer.sections.map((section, idx) => (
                            <div key={`${section.heading}-${idx}`} className="space-y-1">
                              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                {section.heading}
                              </h4>
                              <ul className="list-disc pl-4 space-y-1 text-sm text-slate-700 leading-snug">
                                {section.items.map((item, itemIdx) => (
                                  <li key={`${itemIdx}-${item.slice(0, 16)}`}>
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.sources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {msg.sources.map((source) => (
                            <Link
                              key={`${source.url}-${source.title}`}
                              href={source.url}
                              className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800 hover:bg-green-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                            >
                              {`View: ${source.title}`}
                            </Link>
                          ))}
                        </div>
                      )}

                      <CardContactFooter whatsappMessage={prefillMessage} />

                      {msg.ai && (
                        <p className="text-[11px] text-slate-500 leading-snug">
                          Generated from our website content. Please confirm details with us.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {!hasUserMessage && !isLoading && (
                <div className="flex flex-wrap gap-1.5 pt-1 pl-9">
                  {PRODUCT_SUGGESTIONS.map((title) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => void sendQuestion(title)}
                      className="rounded-full border border-green-200 bg-white px-3 py-1.5 text-xs font-medium text-green-800 hover:bg-green-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                    >
                      {title}
                    </button>
                  ))}
                  <a
                    href={getWhatsAppLink()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-green-700 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                  >
                    Request a quote
                  </a>
                </div>
              )}

              {followUpQuestions.length > 0 && (
                <div className="space-y-1.5 pt-1 pl-9">
                  <p className="text-[11px] font-medium text-slate-500">
                    Follow-up questions:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {followUpQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void sendQuestion(question)}
                        className="rounded-full border border-green-200 bg-white px-3 py-1.5 text-xs font-medium text-green-800 hover:bg-green-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="flex items-start gap-2.5">
                  <BotAvatar />
                  <div
                    role="status"
                    aria-label="Assistant is typing"
                    className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-3 shadow-xs"
                  >
                    <span
                      className={`h-2 w-2 rounded-full bg-slate-400 ${
                        shouldReduceMotion ? "" : "animate-bounce"
                      }`}
                    />
                    <span
                      style={
                        shouldReduceMotion
                          ? undefined
                          : { animationDelay: "150ms" }
                      }
                      className={`h-2 w-2 rounded-full bg-slate-400 ${
                        shouldReduceMotion ? "" : "animate-bounce"
                      }`}
                    />
                    <span
                      style={
                        shouldReduceMotion
                          ? undefined
                          : { animationDelay: "300ms" }
                      }
                      className={`h-2 w-2 rounded-full bg-slate-400 ${
                        shouldReduceMotion ? "" : "animate-bounce"
                      }`}
                    />
                    <span className="sr-only">Assistant is typing</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Persistent Contact Bar */}
            <div
              role="region"
              aria-label="Direct contact"
              className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 shrink-0"
            >
              <span className="text-xs font-medium text-slate-600">
                Contact our team
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={getTelLink()}
                  className="inline-flex items-center gap-1 rounded-lg border border-green-700 bg-white hover:bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>Call</span>
                </a>
                <a
                  href={barWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#15803d] hover:bg-[#14532d] px-2.5 py-1 text-xs font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>
              </div>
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
                className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#15803d] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || input.trim().length === 0}
                aria-label="Send message"
                className="inline-flex items-center justify-center rounded-xl bg-[#15803d] hover:bg-[#14532d] disabled:opacity-50 disabled:pointer-events-none px-3.5 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-right Launcher Button */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close support chat" : "Open support chat"}
        aria-expanded={isOpen}
        className="interactive fixed bottom-6 sm:bottom-8 right-4 sm:right-6 z-50 flex items-center justify-center bg-[#15803d] hover:bg-[#14532d] text-white w-14 h-14 rounded-full shadow-lg shadow-green-900/20 transition-all hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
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
