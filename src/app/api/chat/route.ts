import { NextResponse } from "next/server";
import MiniSearch from "minisearch";
import { knowledgeBase, type KnowledgeDocument } from "@/lib/chatbot/knowledge";
import { generateAnswer } from "@/lib/chatbot/llm";
import { matchPresetResponse } from "@/lib/chatbot/presets";
import {
  consumeAiQuota,
  getClientIp,
  hashIp,
  isBurstRateLimited,
} from "@/lib/chatbot/limits";
import { getWhatsAppLink, siteConfig } from "@/lib/site-config";

const AI_PER_IP_PER_DAY = 3;
const AI_GLOBAL_PER_DAY = 100;

const MIN_SCORE = 3;
const MAX_RESULTS = 3;
const MAX_QUERY_LENGTH = 300;
const MAX_ANSWER_LENGTH = 260;

const STOP_WORDS = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "by", "can", "do",
  "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "or",
  "our", "the", "their", "them", "they", "this", "to", "us", "we", "what",
  "when", "where", "which", "who", "why", "will", "with", "you", "your",
]);

const searchIndex = new MiniSearch<KnowledgeDocument>({
  fields: ["title", "text"],
  storeFields: ["title", "url", "text"],
  processTerm: (term) => {
    const lower = term.toLowerCase();
    return STOP_WORDS.has(lower) ? null : lower;
  },
  searchOptions: {
    boost: { title: 3 },
    prefix: true,
    fuzzy: 0.2,
  },
});

searchIndex.addAll(knowledgeBase);

function trimToSentenceBoundary(text: string, maxLength = MAX_ANSWER_LENGTH): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  const slice = normalized.slice(0, maxLength);
  let lastSentenceEnd = -1;
  const sentenceEndPattern = /[.!?](?=\s|$)/g;
  let match: RegExpExecArray | null = sentenceEndPattern.exec(slice);
  while (match !== null) {
    lastSentenceEnd = match.index + 1;
    match = sentenceEndPattern.exec(slice);
  }

  if (lastSentenceEnd > 0) {
    return slice.slice(0, lastSentenceEnd).trim();
  }

  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace > 0) {
    return `${slice.slice(0, lastSpace).trim()}…`;
  }

  return slice;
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
  if (isBurstRateLimited(ipHash)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 }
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

  const preset = matchPresetResponse(query);
  if (preset) {
    return NextResponse.json({
      found: true,
      answer: preset.answer,
      sources: preset.sources,
    });
  }

  const hits = searchIndex
    .search(query, {
      boost: { title: 3 },
      prefix: true,
      fuzzy: 0.2,
    })
    .filter((hit) => hit.score >= MIN_SCORE)
    .slice(0, MAX_RESULTS);

  if (hits.length === 0) {
    return buildNotFoundResponse(query);
  }

  const bestHit = hits[0];
  const bestText = typeof bestHit.text === "string" ? bestHit.text : "";
  const keywordAnswer = trimToSentenceBoundary(bestText, MAX_ANSWER_LENGTH);
  const sources = hits.map((hit) => ({
    title: typeof hit.title === "string" ? hit.title : "",
    url: typeof hit.url === "string" ? hit.url : "/",
  }));

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json({
      found: true,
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
    });

    if (!llmResult.answerable) {
      return buildNotFoundResponse(query);
    }

    return NextResponse.json({
      found: true,
      answer: llmResult.answer,
      sources,
      ai: true,
    });
  } catch {
    return NextResponse.json({
      found: true,
      answer: keywordAnswer,
      sources,
    });
  }
}
