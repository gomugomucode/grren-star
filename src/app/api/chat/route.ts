import { NextResponse } from "next/server";
import MiniSearch from "minisearch";
import { knowledgeBase, type KnowledgeDocument } from "@/lib/chatbot/knowledge";
import { getWhatsAppLink, siteConfig } from "@/lib/site-config";

const MIN_SCORE = 3;
const MAX_RESULTS = 3;
const MAX_QUERY_LENGTH = 300;
const MAX_ANSWER_LENGTH = 600;
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

const STOP_WORDS = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "by", "can", "do",
  "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "or",
  "our", "the", "their", "them", "they", "this", "to", "us", "we", "what",
  "when", "where", "which", "who", "why", "will", "with", "you", "your",
]);

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

// Note: In-memory per-IP rate limiting only persists within a single server instance;
// replace with a shared store (e.g., Upstash Redis) in serverless production.
const rateLimitStore = new Map<string, RateLimitBucket>();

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

function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function isRateLimited(clientKey: string, now = Date.now()): boolean {
  if (rateLimitStore.size > 1000) {
    for (const [key, bucket] of rateLimitStore.entries()) {
      if (bucket.resetAt <= now) {
        rateLimitStore.delete(key);
      }
    }
  }

  const existing = rateLimitStore.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  existing.count += 1;
  return false;
}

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

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  if (isRateLimited(clientIp)) {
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

  const hits = searchIndex
    .search(query, {
      boost: { title: 3 },
      prefix: true,
      fuzzy: 0.2,
    })
    .filter((hit) => hit.score >= MIN_SCORE)
    .slice(0, MAX_RESULTS);

  if (hits.length === 0) {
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

  const bestHit = hits[0];
  const bestText = typeof bestHit.text === "string" ? bestHit.text : "";
  const answer = trimToSentenceBoundary(bestText, MAX_ANSWER_LENGTH);
  const sources = hits.map((hit) => ({
    title: typeof hit.title === "string" ? hit.title : "",
    url: typeof hit.url === "string" ? hit.url : "/",
  }));

  return NextResponse.json({
    found: true,
    answer,
    sources,
  });
}
