import { NextResponse } from "next/server";
import { generateAnswer } from "@/lib/chatbot/llm";
import { matchPresetResponse } from "@/lib/chatbot/presets";
import {
  isPurePromptInjection,
  retrieveKnowledge,
  type ChatHistoryItem,
  type StructuredAnswer,
} from "@/lib/chatbot/retrieval";
import {
  consumeAiQuota,
  consumeRateLimit,
  getClientIp,
  hashIp,
} from "@/lib/chatbot/limits";
import { getWhatsAppLink, siteConfig } from "@/lib/site-config";
import { parseJsonRequestBody } from "@/lib/validation";

const AI_PER_IP_PER_DAY = 3;
const AI_GLOBAL_PER_DAY = 100;
const CHAT_BURST_LIMIT = 20;
const CHAT_BURST_WINDOW_SEC = 60;
const CHAT_HOURLY_LIMIT = 60;
const CHAT_HOURLY_WINDOW_SEC = 3600;
const MAX_CHAT_BODY_BYTES = 8 * 1024;
const MAX_QUERY_LENGTH = 300;
const MAX_HISTORY_ITEMS = 6;
const MAX_HISTORY_TEXT_LENGTH = 300;

export type { StructuredAnswer };

function chatJson(body: Record<string, unknown>, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store, private");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return NextResponse.json(body, {
    ...init,
    headers,
  });
}

function normalizeHistory(rawHistory: unknown): ChatHistoryItem[] {
  if (!Array.isArray(rawHistory)) return [];

  const sanitized: ChatHistoryItem[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as { role?: unknown; text?: unknown };
    if (
      (rec.role !== "user" && rec.role !== "assistant") ||
      typeof rec.text !== "string"
    ) {
      continue;
    }
    const text = rec.text.replace(/\s+/g, " ").trim().slice(0, MAX_HISTORY_TEXT_LENGTH);
    if (!text) continue;
    sanitized.push({ role: rec.role, text });
    if (sanitized.length >= MAX_HISTORY_ITEMS) break;
  }

  return sanitized;
}

function buildNotFoundResponse(query: string) {
  const message = `I couldn't find that answer on our website. Please call us at ${siteConfig.phoneDisplay} or reach us on WhatsApp and our team will be glad to help.`;
  const whatsapp = getWhatsAppLink(
    `Hello ${siteConfig.name}, I have a question: ${query}`
  );

  return chatJson({
    found: false,
    message,
    phone: siteConfig.phoneDisplay,
    whatsapp,
  });
}

export async function POST(request: Request) {
  const ipHash = hashIp(getClientIp(request));
  const burst = await consumeRateLimit({
    namespace: "chat:burst",
    key: ipHash,
    limit: CHAT_BURST_LIMIT,
    windowSec: CHAT_BURST_WINDOW_SEC,
  });
  if (!burst.allowed) {
    console.warn(
      `[Security][chat] Burst rate limit exceeded (ipHash=${ipHash.slice(0, 12)})`
    );
    return chatJson(
      { error: "Too many requests. Please wait a minute and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(burst.retryAfterSec) },
      }
    );
  }

  const hourly = await consumeRateLimit({
    namespace: "chat:hourly",
    key: ipHash,
    limit: CHAT_HOURLY_LIMIT,
    windowSec: CHAT_HOURLY_WINDOW_SEC,
  });
  if (!hourly.allowed) {
    console.warn(
      `[Security][chat] Hourly anti-scraping limit exceeded (ipHash=${ipHash.slice(0, 12)})`
    );
    return chatJson(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(hourly.retryAfterSec) },
      }
    );
  }

  const parsedJson = await parseJsonRequestBody(request, MAX_CHAT_BODY_BYTES);
  if (!parsedJson.ok) {
    if (parsedJson.status === 413) {
      console.warn(
        `[Security][chat] Rejected oversized payload (ipHash=${ipHash.slice(0, 12)})`
      );
    }
    return chatJson(
      {
        error:
          parsedJson.status === 413
            ? parsedJson.error
            : "Invalid JSON body.",
      },
      { status: parsedJson.status }
    );
  }

  const body = parsedJson.data;
  if (!("q" in body) || typeof body.q !== "string") {
    return chatJson(
      { error: "Query 'q' must be a non-empty string." },
      { status: 400 }
    );
  }

  const rawQuery = body.q;
  const query = rawQuery.trim();
  if (query.length === 0 || rawQuery.length > MAX_QUERY_LENGTH) {
    return chatJson(
      { error: "Query 'q' must be between 1 and 300 characters." },
      { status: 400 }
    );
  }

  if (isPurePromptInjection(query)) {
    console.warn(
      `[Security][chat] Ignored prompt-injection pattern (ipHash=${ipHash.slice(0, 12)})`
    );
    return buildNotFoundResponse(query);
  }

  const history = normalizeHistory(body.history);

  const preset = matchPresetResponse(query);
  if (preset) {
    return chatJson({
      found: true,
      ai: false,
      answer: preset.answer,
      sources: preset.sources,
    });
  }

  const retrieval = retrieveKnowledge(query, history);
  if (!retrieval.found || !retrieval.keywordAnswer) {
    return buildNotFoundResponse(query);
  }

  const { hits, sources, keywordAnswer } = retrieval;

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return chatJson({
      found: true,
      ai: false,
      answer: keywordAnswer,
      sources,
    });
  }

  const { allowed } = await consumeAiQuota({
    ipHash,
    perIpPerDay: AI_PER_IP_PER_DAY,
    globalPerDay: AI_GLOBAL_PER_DAY,
  });

  if (!allowed) {
    return chatJson({
      found: true,
      ai: false,
      answer: keywordAnswer,
      sources,
      aiLimited: true,
    });
  }

  try {
    const contexts = hits.map((hit) => ({
      title: typeof hit.title === "string" ? hit.title : "",
      text: typeof hit.text === "string" ? hit.text : "",
    }));

    const llmResult = await generateAnswer({
      question: query,
      contexts,
      ...(history.length > 0 ? { history } : {}),
    });

    if (!llmResult.answerable) {
      return buildNotFoundResponse(query);
    }

    return chatJson({
      found: true,
      ai: true,
      answer: {
        title: llmResult.title,
        summary: llmResult.summary,
        sections: llmResult.sections,
      },
      sources,
    });
  } catch {
    return chatJson({
      found: true,
      ai: false,
      answer: keywordAnswer,
      sources,
    });
  }
}
