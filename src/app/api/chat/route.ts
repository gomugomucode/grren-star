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

const AI_PER_IP_PER_DAY = 3;
const AI_GLOBAL_PER_DAY = 100;
const MAX_QUERY_LENGTH = 300;
const MAX_HISTORY_ITEMS = 6;
const MAX_HISTORY_TEXT_LENGTH = 300;

export type { StructuredAnswer };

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

  return NextResponse.json({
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
    limit: 20,
    windowSec: 60,
  });
  if (!burst.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(burst.retryAfterSec) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("q" in body) ||
    typeof body.q !== "string"
  ) {
    return NextResponse.json(
      { error: "Query 'q' must be a non-empty string." },
      { status: 400 }
    );
  }

  const rawQuery = body.q;
  const query = rawQuery.trim();
  if (query.length === 0 || rawQuery.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      { error: "Query 'q' must be between 1 and 300 characters." },
      { status: 400 }
    );
  }

  if (isPurePromptInjection(query)) {
    return buildNotFoundResponse(query);
  }

  const history = normalizeHistory((body as { history?: unknown }).history);

  const preset = matchPresetResponse(query);
  if (preset) {
    return NextResponse.json({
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
    return NextResponse.json({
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
    return NextResponse.json({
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

    return NextResponse.json({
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
    return NextResponse.json({
      found: true,
      ai: false,
      answer: keywordAnswer,
      sources,
    });
  }
}
