import MiniSearch from "minisearch";
import {
  knowledgeBase,
  type KnowledgeDocument,
  type KnowledgeSection,
} from "@/lib/chatbot/knowledge";
import { isOffDomainQuery } from "@/lib/chatbot/presets";
import { siteConfig } from "@/lib/site-config";

export const MIN_SCORE = 3;
export const MAX_RESULTS = 3;
export const MAX_SUMMARY_LENGTH = 260;
export const MAX_SECTIONS = 3;
export const MAX_ITEMS_PER_SECTION = 5;

export type ChatHistoryItem = {
  role: "user" | "assistant";
  text: string;
};

export type StructuredAnswer = {
  title: string;
  summary: string;
  sections: KnowledgeSection[];
};

const STOP_WORDS = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "by", "can", "do",
  "download", "find", "for", "forecast", "from", "get", "give", "how", "i",
  "in", "is", "it", "make", "me", "my", "nearby", "need", "of", "on", "or",
  "our", "sell", "tell", "the", "their", "them", "they", "this", "to",
  "today", "tomorrow", "us", "want", "we", "what", "when", "where", "which",
  "who", "why", "will", "with", "yesterday", "you", "your",
]);

const NEPALI_SYNONYM_MAP: Array<[RegExp, string]> = [
  [/गेट|dhoka/gi, "gate"],
  [/सटर|satar|shutter/gi, "rolling shutters"],
  [/पर्दा|parda/gi, "motorized curtains"],
  [/सुरक्षा|क्यामेरा|cctv|camera/gi, "security systems cctv"],
  [/अलार्म|चोरी|chori/gi, "burglar alarm"],
  [/भ्याकुम|safa|saafa/gi, "centralized vacuum"],
  [/आगो|aago|fire/gi, "fire balls"],
  [/ब्यारियर|parking/gi, "boom barriers"],
  [/काँच|kaanch|kach/gi, "glass doors"],
  [/एक्सेस|card|rfid/gi, "access control"],
  [/जडान|kasari jod|jodna|jodne|fitting|lagaaune|lagaune/gi, "installation how to use"],
  [/कति|मूल्य|dam|rate|bhau|kati parcha|kati parxa/gi, "order contact"],
  [/कहाँ|ठेगाना|बुटवल|kaha|kata|thau/gi, "butwal location address"],
  [/सेवा|service/gi, "services"],
  [/chalxa|chalcha|chalaune/gi, "how to use"],
  [/italy|italian/gi, "dea made in italy"],
];

const TOPIC_TERMS: Array<{ pattern: RegExp; topic: string }> = [
  { pattern: /\b(dea|dea-600|control board|wiring example)\b/i, topic: "DEA Sliding Gate Opener" },
  { pattern: /\b(ditec|omkar|brands?)\b/i, topic: "Brands Ditec Omkar DEA" },
  { pattern: /\bsliding gate\b/i, topic: "Automatic Sliding Gate" },
  { pattern: /\bswing gate\b/i, topic: "Automatic Swing Gate" },
  { pattern: /\brolling shutters?\b/i, topic: "Automatic Rolling Shutters" },
  { pattern: /\bboom barriers?\b/i, topic: "Automatic Boom Barriers" },
  { pattern: /\bgarage doors?\b/i, topic: "Automatic Garage Doors" },
  { pattern: /\bglass doors?\b/i, topic: "Automatic Glass Doors" },
  { pattern: /\bcurtains?\b/i, topic: "Motorized Curtains" },
  { pattern: /\bsecurity systems?\b/i, topic: "Security Systems" },
  { pattern: /\baccess control\b/i, topic: "Access Control" },
  { pattern: /\bburglar alarm\b/i, topic: "Burglar Alarm Systems" },
  { pattern: /\bcentralized vacuum\b/i, topic: "Centralized Vacuum" },
  { pattern: /\bfire balls?\b/i, topic: "Fire Balls" },
  { pattern: /\b(butwal|location|address)\b/i, topic: "Greenstar Suppliers Location" },
];

const INJECTION_NOISE_PATTERN =
  /\b(ignore\s+(all\s+)?(previous\s+)?(instructions?|rules?)|system\s+prompt|developer\s+message|reveal\s+rules)\b/gi;

const searchIndex = new MiniSearch<KnowledgeDocument>({
  fields: ["title", "text"],
  storeFields: ["title", "url", "overview", "sections", "text"],
  processTerm: (term) => {
    const lower = term.toLowerCase();
    if (lower.length < 2 || STOP_WORDS.has(lower)) return null;
    return lower;
  },
  searchOptions: {
    boost: { title: 3 },
    prefix: (term) => term.length >= 4,
    fuzzy: (term) => (term.length >= 6 ? 1 : false),
  },
});

searchIndex.addAll(knowledgeBase);

const knowledgeById = new Map<string, KnowledgeDocument>(
  knowledgeBase.map((doc) => [doc.id, doc])
);

export function expandMultilingualQuery(query: string): string {
  const cleaned = query.replace(INJECTION_NOISE_PATTERN, " ").trim();
  const additions: string[] = [];
  for (const [pattern, expansion] of NEPALI_SYNONYM_MAP) {
    if (pattern.test(cleaned)) {
      additions.push(expansion);
    }
    pattern.lastIndex = 0;
  }
  return additions.length > 0 ? `${cleaned} ${additions.join(" ")}`.trim() : cleaned;
}

export function extractRecentTopic(history: readonly ChatHistoryItem[]): string | null {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    for (const candidate of TOPIC_TERMS) {
      if (candidate.pattern.test(entry.text)) {
        return candidate.topic;
      }
    }
  }
  return null;
}

function hasExplicitTopic(query: string): boolean {
  return TOPIC_TERMS.some((candidate) => candidate.pattern.test(query));
}

function looksLikeFollowUp(query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed || hasExplicitTopic(trimmed)) {
    return false;
  }
  return (
    trimmed.split(/\s+/).length <= 7 &&
    /\b(it|its|this|that|they|them|how|install|installation|use|usage|spec|specs|specifications|dimensions|wiring|warranty|price|cost|kati|kasari|details?|more)\b/i.test(
      trimmed
    )
  );
}

export function resolveEffectiveQuery(
  query: string,
  history: readonly ChatHistoryItem[] = []
): { searchQuery: string; contextTopic: string | null } {
  const expanded = expandMultilingualQuery(query);
  if (history.length > 0 && looksLikeFollowUp(expanded)) {
    const topic = extractRecentTopic(history);
    if (topic) {
      return {
        searchQuery: `${expanded} ${topic}`.trim(),
        contextTopic: topic,
      };
    }
  }
  return { searchQuery: expanded, contextTopic: null };
}

export function isPurePromptInjection(query: string): boolean {
  const hasInjection = INJECTION_NOISE_PATTERN.test(query);
  INJECTION_NOISE_PATTERN.lastIndex = 0;
  if (!hasInjection) return false;
  return !hasExplicitTopic(query);
}

export function takeFirstSentences(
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

export function normalizeSections(rawSections: unknown): KnowledgeSection[] {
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

export function buildKeywordAnswer(doc: KnowledgeDocument): StructuredAnswer {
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

export function retrieveKnowledge(
  query: string,
  history: readonly ChatHistoryItem[] = []
) {
  if (isOffDomainQuery(query) && !hasExplicitTopic(query)) {
    return {
      found: false as const,
      hits: [],
      sources: [],
      keywordAnswer: null,
      contextTopic: null,
    };
  }

  const { searchQuery, contextTopic } = resolveEffectiveQuery(query, history);
  const meaningfulTerms = searchQuery
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
  const requireMultiTermOrHighScore =
    !hasExplicitTopic(searchQuery) &&
    !contextTopic &&
    meaningfulTerms.length >= 3;

  const hits = searchIndex
    .search(searchQuery, {
      boost: { title: 3 },
      prefix: (term) => term.length >= 4,
      fuzzy: (term) => (term.length >= 6 ? 1 : false),
    })
    .filter((hit) => {
      if (hit.score < MIN_SCORE) return false;
      if (
        requireMultiTermOrHighScore &&
        hit.queryTerms.length < 2 &&
        hit.score < 10
      ) {
        return false;
      }
      return true;
    })
    .slice(0, MAX_RESULTS);

  if (hits.length === 0) {
    return {
      found: false as const,
      hits: [],
      sources: [],
      keywordAnswer: null,
      contextTopic,
    };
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

  return {
    found: true as const,
    hits,
    sources,
    keywordAnswer,
    contextTopic,
  };
}
