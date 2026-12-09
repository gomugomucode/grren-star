import { NextResponse } from "next/server";
import MiniSearch from "minisearch";
import {
  knowledgeBase,
  type KnowledgeDocument,
  type KnowledgeSection,
} from "@/lib/chatbot/knowledge";
import { generateAnswer } from "@/lib/chatbot/llm";
import { matchPresetResponse } from "@/lib/chatbot/presets";
import {
  consumeAiQuota,
  consumeRateLimit,
  getClientIp,
  hashIp,
} from "@/lib/chatbot/limits";
import { getWhatsAppLink, siteConfig } from "@/lib/site-config";

const AI_PER_IP_PER_DAY = 3;
const AI_GLOBAL_PER_DAY = 100;

const MIN_SCORE = 3;
const MAX_RESULTS = 3;
const MAX_QUERY_LENGTH = 300;
const MAX_SUMMARY_LENGTH = 260;
const MAX_SECTIONS = 3;
const MAX_ITEMS_PER_SECTION = 5;

export type StructuredAnswer = {
  title: string;
  summary: string;
  sections: KnowledgeSection[];
};

const STOP_WORDS = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "by", "can", "do",
  "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "or",
  "our", "the", "their", "them", "they", "this", "to", "us", "we", "what",
  "when", "where", "which", "who", "why", "will", "with", "you", "your",
]);

const searchIndex = new MiniSearch<KnowledgeDocument>({
  fields: ["title", "text"],
  storeFields: ["title", "url", "overview", "sections", "text"],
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

const knowledgeById = new Map<string, KnowledgeDocument>(
  knowledgeBase.map((doc) => [doc.id, doc])
);

function takeFirstSentences(
  text: string,
  maxSentences = 2,
  maxLength = MAX_SUMMARY_LENGTH
): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return "";

  const matches: string[] = [];
  const sentencePattern = /[^.!?]+[.!?]+(?=\s|$)/g;
  let match: RegExpExecArray | null = sentencePattern.exec(normalized);
  while (match !== null && matches.length < maxSentences) {
    matches.push(match[0].trim());
    match = sentencePattern.exec(normalized);
  }

  const candidate = matches.length > 0 ? matches.join(" ") : normalized;
  if (candidate.length <= maxLength) {
    return candidate;
  }

  const slice = candidate.slice(0, maxLength);
  const firstEnd = slice.search(/[.!?](?=\s|$)/);
  if (firstEnd > 0) {
    return slice.slice(0, firstEnd + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(" ");
  return lastSpace > 0 ? `${slice.slice(0, lastSpace).trim()}...` : slice;
}

function normalizeSections(rawSections: unknown): KnowledgeSection[] {
  if (!Array.isArray(rawSections)) return [];

  const result: KnowledgeSection[] = [];
  for (const entry of rawSections) {
    if (!entry || typeof entry !== "object") continue;
    const sec = entry as { heading?: unknown; items?: unknown };
    if (typeof sec.heading !== "string" || !Array.isArray(sec.items)) continue;

    const heading = sec.heading.trim();
    const items = sec.items
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .slice(0, MAX_ITEMS_PER_SECTION);

    if (heading && items.length > 0) {
      result.push({ heading, items });
    }
    if (result.length >= MAX_SECTIONS) break;
  }

  return result;
}

function buildKeywordAnswer(doc: KnowledgeDocument): StructuredAnswer {
  const summary = takeFirstSentences(
    doc.overview || doc.text,
    2,
    MAX_SUMMARY_LENGTH
  );
  const sections = normalizeSections(doc.sections);

  return {
    title: doc.title || siteConfig.name,
    summary,
    sections,
  };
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

  const preset = matchPresetResponse(query);
  if (preset) {
    return NextResponse.json({
      found: true,
      ai: false,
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
  const matchedDoc = knowledgeById.get(String(bestHit.id));
  const keywordAnswer = matchedDoc
    ? buildKeywordAnswer(matchedDoc)
    : buildKeywordAnswer({
        id: String(bestHit.id),
        title: typeof bestHit.title === "string" ? bestHit.title : siteConfig.name,
        url: typeof bestHit.url === "string" ? bestHit.url : "/",
        overview: typeof bestHit.text === "string" ? bestHit.text : "",
        sections: [],
        text: typeof bestHit.text === "string" ? bestHit.text : "",
      });
  const sources = hits.map((hit) => ({
    title: typeof hit.title === "string" ? hit.title : "",
    url: typeof hit.url === "string" ? hit.url : "/",
  }));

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
