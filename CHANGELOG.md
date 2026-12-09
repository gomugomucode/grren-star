# Changelog

All notable changes to the Greenstar Suppliers web application are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [2026-12-08]

### Changed
- **Phase 4 AI Chatbot Improvements:** Added DEA (`page:dea`) and supplied brands (`page:brands`, normalizing empty display names cleanly) to `src/lib/chatbot/knowledge.ts`, extracted `src/lib/chatbot/retrieval.ts` with multi-turn follow-up topic resolution (`history`), Nepali Devanagari & Romanized Nepali synonym expansion, token-length/prefix/fuzzy & query-coverage filtering, off-domain checks, and prompt-injection noise stripping, added multilingual presets (`\p{M}` diacritic-safe Devanagari normalization and `isOffDomainQuery`) in `src/lib/chatbot/presets.ts`, enforced `maxOutputTokens` (`450`) and prompt-leakage checks in `src/lib/chatbot/llm.ts` (`DEFAULT_LLM_MODEL = "gemini-2.5-flash-lite"`), sent recent bounded `history` from `src/components/ChatWidget.tsx`, and added a 56-question chatbot evaluation benchmark (`src/lib/chatbot/__tests__/evaluation.test.ts`).
- **Phase 3 Admin Dashboard:** Added server-authenticated `/admin` portal and `/admin/login` (`force-dynamic`, `noindex`), `src/lib/admin-auth.ts` (HMAC-SHA256 HttpOnly cookie sessions, `scrypt`/`timingSafeEqual` password verification, same-origin CSRF checks), `src/lib/admin-validation.ts`, `src/lib/admin-records.ts`, protected API routes (`/api/admin/login`, `/api/admin/logout`, `/api/admin/leads`, `/api/admin/leads/[id]`, `/api/admin/rfq`, `/api/admin/rfq/[id]`), search/filter/pagination + status/notes/follow-up/assignment editing UI (`AdminDashboardClient.tsx`, `AdminLoginForm.tsx`), `Disallow: /admin` & `/api/` in `robots.txt`, env keys in `.env.example`, and Phase 3 Jest auth/route tests.
- **Phase 2 Business Data Management:** Added `LeadStatus` (`NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, `LOST`), `RfqStatus` (`NEW`, `REVIEWING`, `QUOTED`, `APPROVED`, `REJECTED`, `COMPLETED`), `source`, `followUpAt`, `internalNotes`, `assignedTo`, `emailDelivered`, `emailStatus`, `emailError`, `updatedAt`, and query indexes to `prisma/schema.prisma` with non-destructive additive migration `prisma/migrations/20261209062500_add_lifecycle_tracking/migration.sql`, updated `prisma.config.ts` (loads `.env.local` before `.env`) and `package.json` (`db:generate`, `db:migrate:deploy`), and wired source/delivery-status persistence into `/api/leads`, `/api/rfq`, `ContactForm.tsx`, and `RFQForm.tsx`.
- **Phase 1 Security & Data Reliability:** Escaped all HTML values, mailto links, and email headers in `src/lib/mail.ts` (replacing obsolete Apex Automation branding with `siteConfig` and stripping raw PII from logs), eliminated simulated DB success/fabricated IDs in `/api/leads`, `/api/rfq`, and `src/lib/prisma.ts`, extracted `src/lib/submissions.ts` and `src/lib/validation.ts` (strict lengths, whitespace normalization, international/Nepali phone check, bounded integer quantity, malformed JSON `400`, honeypot protection), upgraded `src/lib/rate-limit.ts` + `src/lib/chatbot/limits.ts` with trusted edge-IP parsing, Redis-backed burst rate limits, and duplicate submission prevention across `/api/chat`, `/api/leads`, and `/api/rfq`, updated `ContactForm.tsx`/`RFQForm.tsx`/`LeadForm.tsx` delivery reporting, and added Phase 1 Jest unit/route tests.
- Hardened `Interactive Site View` (`src/components/home/ProductDiagram.tsx`, `src/components/home/ProductDiagram.module.css`) with a software `requestAnimationFrame` clock fallback when SMIL `getCurrentTime` is unavailable or paused, memoized `SCENE_MARKUP` to prevent re-render SVG resets, explicit `aspect-ratio: 1140 / 640`, pin stacking (`z-index: 2`), narrow-viewport card sizing (`max-width: calc(100% - 32px)`), and Jest + RTL coverage (`src/components/home/__tests__/ProductDiagram.test.tsx`).
- Added `Home` (`/`) and `DEA` (`/dea`) links to `src/components/Navbar.tsx` and `src/components/Footer.tsx` (with `DEA` ordered before `Products` on both the navbar and homepage).
- Added `/dea` (`src/app/dea/page.tsx`), homepage `<DeaSection />` (`src/components/DeaSection.tsx`) with the updated DEA Made in Italy logo (`public/dea/dea-logo.png`), Italian motor details (`Italian Motor · Made in Italy`), an Explore button, clean unit photo (`public/dea/dea-motor.png`), clean dimensions diagram (`public/dea/dea-dimensions.jpg`), and structured Technical Specifications HTML table (`src/components/DeaSpecsTable.tsx`) without a table screenshot image, typed data (`src/data/dea.ts`), and `/dea` in `src/app/sitemap.xml/route.ts`.
- Removed unverified certifications/metrics claims from About (`src/lib/about.ts`, `src/components/TrustSection.tsx`, `src/lib/chatbot/knowledge.ts`) and added optional `company` metadata fields (`CompanyDetails`) in `src/lib/site-config.ts`.
- Added `src/data/brands.ts` (Ditec with `public/brands/ditec-logo.png`, Omkar, and DEA with `public/dea/dea-logo.png` under `reseller` defaults), `/brands` (`src/app/brands/page.tsx`), `/brands/[slug]` (`src/app/brands/[slug]/page.tsx`), reusable `<BrandsStrip />` (`src/components/BrandsStrip.tsx`) on the home and About pages, and dynamic `/brands`, `/brands/[slug]`, and `/products/[slug]` routes in `src/app/sitemap.xml/route.ts`.
- Extended `Product` in `src/lib/products.ts` with optional `brandSlug`, `howItWorks`, `models`, `specs`, `components`, and `brochure` fields, and updated `src/app/products/[slug]/page.tsx` to render those sections conditionally plus `schema.org` `Product` JSON-LD.
- Added `isDatabaseConfigured` and `isSmtpConfigured` checks in `src/lib/mail.ts`, returning HTTP `503` with a server error log from `/api/leads` and `/api/rfq` when neither database nor SMTP is configured.
- Moved stray prototype files (`index.html`, `Greenstar Suppliers_ automation across your site.html`, `greenstar-scene.svg`) into `docs/prototype/`.
- Configured `turbopack.root` in `next.config.ts` so Next.js resolves this project directory instead of parent lockfiles.
- Upgraded the homepage `Interactive Site View` (`src/components/home/scene-markup.ts`, `src/data/hotspots.ts`, `src/components/home/ProductDiagram.tsx`, and `src/components/home/ProductDiagram.module.css`) from `greenstar.html` with an 84-second synchronized 12-stage SMIL workflow, live stage caption, 12-segment progress/seek timeline bar, Previous/Pause/Next transport controls, active pin highlighting, and per-stage zoom loop.

## [2026-12-07]

### Changed
- Replaced `index.html`, `src/components/home/scene-markup.ts`, `src/data/hotspots.ts`, and `src/components/home/ProductDiagram.tsx` diagram scene & hotspot coordinates with the updated SMIL-animated compound illustration from `automation-site.html` (delivery vans, workers, and calibrated 12-pin coordinates mapped to product pages).

## [2026-12-06]

### Changed
- Upgraded `src/lib/chatbot/knowledge.ts`, `src/lib/chatbot/presets.ts`, `src/lib/chatbot/llm.ts`, and `src/app/api/chat/route.ts` to produce structured `{ title, summary, sections }` chatbot responses backed by labeled document sections, runtime validation/truncation (summary <= 60 words, <= 3 sections, <= 5 items/section, <= 25 words/item), and plain-text enforcement.
- Redesigned `src/components/ChatWidget.tsx` with structured answer cards, `View: [title]` source chips, unified `siteConfig` Call/WhatsApp card footers, header `Order on WhatsApp` quick button, compact persistent contact bar above the input (`Contact our team` label + `Call` `tel:` button + latest-query `WhatsApp` button, without raw phone number or hours clutter), product-title starter chips + `Request a quote` link, contextual follow-up question chips after replies, brand avatar (`siteConfig.logo`), three-dot typing animation, and bottom-right positioning.
- Removed standalone `<WhatsAppFloat />` renders from all pages (`src/app/page.tsx`, `src/app/about/page.tsx`, `src/app/contact/page.tsx`, `src/app/products/page.tsx`, `src/app/products/[slug]/page.tsx`, `src/app/services/page.tsx`, `src/app/services/[slug]/page.tsx`) in favor of integrated WhatsApp access inside `ChatWidget`.
- Removed `siteConfig.businessHours` from `ChatWidget` contact bar, `src/lib/chatbot/knowledge.ts`, and `src/lib/chatbot/presets.ts` so opening hours no longer appear in the chatbot UI or answers.
- Fixed duplicate React message keys (`user-1`, `bot-3`, `user-4`) across Fast Refresh reloads in `src/components/ChatWidget.tsx` by generating collision-free IDs from previous message state via `createUniqueMessageId`.
- Updated Jest and React Testing Library tests in `src/lib/chatbot/__tests__/knowledge.test.ts`, `src/lib/chatbot/__tests__/llm.test.ts`, and `src/components/__tests__/ChatWidget.test.tsx` to cover structured answers, contact bars/footers, chip disappearance, invalid-shape fallbacks, and XSS-safe plain-text rendering.

## [2026-12-04]

### Added
- Grounded Gemini LLM summarization adapter (`generateAnswer`) in `src/lib/chatbot/llm.ts` using `@google/genai` (`DEFAULT_LLM_MODEL = "gemini-3.5-flash-lite"`, configurable via `GEMINI_API_KEY` and `LLM_MODEL`), with strict JSON parsing, 8s timeout, prompt-injection hardening, and phone/URL output filtering.
- Daily AI quota and per-minute burst rate limiting in `src/lib/chatbot/limits.ts` (`AI_PER_IP_PER_DAY = 3`, `AI_GLOBAL_PER_DAY = 100` in `src/app/api/chat/route.ts`) keyed by salted SHA-256 IP hashes, supporting `@upstash/redis` (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) with an in-memory fallback.
- Shared website content modules `src/lib/about.ts` and `src/lib/home-content.ts` used by both site UI pages/components and `src/lib/chatbot/knowledge.ts` as a single source of truth.
- `.env.example` template with placeholder keys for contact overrides (`NEXT_PUBLIC_*`), Gemini chatbot (`GEMINI_API_KEY`, `LLM_MODEL`), Upstash Redis quota configuration (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`), `IP_HASH_SALT`, PostgreSQL (`DATABASE_URL`), and SMTP email settings (`SMTP_*`, `ADMIN_EMAIL`), with `!.env.example` allowed in `.gitignore`.
- Automated test coverage in `src/lib/chatbot/__tests__/llm.test.ts`, expanded `src/lib/chatbot/__tests__/knowledge.test.ts`, and `src/components/__tests__/ChatWidget.test.tsx`.
- Chatbot environment variable and fallback behavior documentation in `README.md`.
- Pre-formed instant chatbot responses (`matchPresetResponse` in `src/lib/chatbot/presets.ts`) for greetings, bot intro, product/service overviews, location/hours, and ordering FAQs without requiring `GEMINI_API_KEY` or consuming daily AI quota, plus a welcome greeting and persistent business-style follow-up quick-question buttons in `src/components/ChatWidget.tsx`.
- This `CHANGELOG.md` file.

### Changed
- Expanded `src/lib/chatbot/knowledge.ts` with `buildCompanyInfoDocument` (from `siteConfig`), `buildAboutDocument`, and `buildHomeDocument` in addition to flattened product and service documents.
- Updated `src/app/api/chat/route.ts` to combine MiniSearch retrieval (`MIN_SCORE = 3`) with optional Gemini summarization, daily quota checks (`aiLimited`), short keyword fallback answers (`MAX_ANSWER_LENGTH = 260`), and `siteConfig`-driven Call/WhatsApp not-found responses.
- Updated `src/components/ChatWidget.tsx` to render `"Generated from our website content. Please confirm details with us."` under AI-generated answers, enable smooth scrolling inside the chat message pane alongside Lenis (`data-lenis-prevent`, `min-h-0`, `overscroll-contain`), and position the launcher on the bottom-right below the WhatsApp button.
- Tightened the system prompt in `src/lib/chatbot/llm.ts` so AI replies stay concise (1–2 short sentences, up to 50 words).
- Refactored `src/app/about/page.tsx`, `src/components/AboutSection.tsx`, `src/components/TrustSection.tsx`, `src/app/page.tsx`, `src/components/Hero.tsx`, and `src/components/Products.tsx` to import shared copy from `src/lib/about.ts` and `src/lib/home-content.ts`.

## [2026-12-03]

### Added
- Website support chatbot (`src/components/ChatWidget.tsx`, `src/app/api/chat/route.ts`, `src/lib/chatbot/knowledge.ts`) using `minisearch` over repo product and service data with Call/WhatsApp fallback, registered in `src/app/layout.tsx`, with unit and component tests.
- Centralized company contact and URL configuration in `src/lib/site-config.ts` (`siteConfig`, `getTelLink`, `getWhatsAppLink`).

## [2026-12-01]

### Added
- Initialized the Greenstar Suppliers Next.js web application, interactive product diagram, product and service detail pages, `README.md`, and `LICENSE`.
