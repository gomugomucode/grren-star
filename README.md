# Greenstar Suppliers

A Next.js website for **Greenstar Suppliers** — entrance and home automation product supply across **Nepal**. Customers can explore an interactive animated site diagram, browse products and services, submit enquiries or RFQs, **call to order**, or **WhatsApp to order**.

## Features

- **Interactive Animated Site Diagram** on the homepage (`Automation for every entry point`) featuring a 12-point SMIL-animated isometric compound, area filter chips, hover/focus tooltips, click-to-zoom inspection cards with `Esc` / background reset, and Pause/Play motion toggle
- **Website Support & WhatsApp Chatbot** (`ChatWidget` + `/api/chat`) on the bottom-right powered by MiniSearch retrieval across products, services, company info, homepage FAQs, and About content, with an optional Gemini (`@google/genai`) grounded summarization layer, integrated WhatsApp ordering/quote links, Call fallback, and daily per-IP/global caps
- **Hero Showcase** for entrance, gate, boom barrier, and garage automation systems
- **Product Catalogue & Detail Pages** (`/products` and `/products/[slug]`) covering 12 automation & safety systems with per-product **Call** and **WhatsApp** order buttons
- **Service Pages** (`/services` and `/services/[slug]`) for local expertise across Nepal
- **Enquiry & RFQ APIs** (`/api/leads` and `/api/rfq`) with optional database persistence and email notifications

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack)
- React 19 + TypeScript
- Tailwind CSS 4
- Framer Motion + GSAP + Lenis
- Lucide React icons
- Prisma + PostgreSQL (optional, for storing enquiries)
- Nodemailer (optional, for email notifications)
- Jest + React Testing Library

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure contact details

Create `.env.local` to override the defaults in `src/lib/site-config.ts`:

```env
NEXT_PUBLIC_PHONE=+9779840913391
NEXT_PUBLIC_PHONE_DISPLAY=+977 9840913391
NEXT_PUBLIC_WHATSAPP=9779840913391
NEXT_PUBLIC_EMAIL=gstarsuppliers2072@gmail.com
```

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_PHONE` | Used for `tel:` links (include country code) |
| `NEXT_PUBLIC_PHONE_DISPLAY` | Shown on the website |
| `NEXT_PUBLIC_WHATSAPP` | WhatsApp number digits only, with country code (no `+`) |
| `NEXT_PUBLIC_EMAIL` | Contact email shown on site |

### 3. Optional: AI Chatbot (`GEMINI_API_KEY` & Upstash Redis)

The website chatbot works out-of-the-box with MiniSearch keyword retrieval. To enable grounded AI summarization on top of retrieved site content, copy `.env.example` into `.env.local` and configure:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
LLM_MODEL=gemini-3.5-flash-lite
IP_HASH_SALT=a-random-secret-salt

# Optional (recommended for serverless production daily limits)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

- `GEMINI_API_KEY` is server-only (never `NEXT_PUBLIC_`). If unset, `/api/chat` returns keyword retrieval answers directly.
- Daily AI quotas (`3` AI answers/IP/day and `100` global AI answers/day) use Upstash Redis (`INCR` + `EXPIREAT`) when configured, or fall back to in-memory counters; once a quota is reached, visitors still receive keyword retrieval answers (`aiLimited: true`).
- Visitor IPs are SHA-256 hashed with `IP_HASH_SALT` and never stored or logged in raw form.

### 4. Admin Portal Authentication (`/admin`)

The internal portal (`/admin`) requires `ADMIN_SESSION_SECRET` (minimum 32 high-entropy characters) and `ADMIN_PASSWORD_HASH` (required in production; plaintext `ADMIN_PASSWORD` is rejected when `NODE_ENV=production`).

Generate a strong session secret and `scrypt` password hash without placing your password in shell history:

```bash
npm run admin:credentials
```

**Session revocation & Redis failure behavior for `/admin`:**
- **PostgreSQL required in production:** When `NODE_ENV=production`, `isAdminAuthConfigured()` requires `DATABASE_URL` as the authoritative session revocation store (`RevokedAdminSession`). Redis-only or process-local revocation is rejected in production (`503` on login/protected routes).
- **Authoritative store (`RevokedAdminSession`):** `POST /api/admin/logout` writes to Redis (best-effort cache) and must persist in PostgreSQL; if PostgreSQL fails (even if Redis succeeded), logout clears the browser cookie (`Max-Age=0`) and returns HTTP `503`.
- **Verification fail-closed guarantee (`isAdminSessionRevoked`):** When Redis misses, evicts keys, or is unavailable after restart, verification still queries PostgreSQL and fails closed (`401` Unauthorized) if PostgreSQL is unreachable.
- **Login rate limiting:** When Redis is unavailable, `POST /api/admin/login` logs once in production and safely degrades to the process-local fixed-window counter without failing closed on network blips.

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Typecheck, lint, test, and production build

```bash
npm ci --dry-run
npx prisma validate
npx prisma generate
npx tsc --noEmit
npm run lint
npm test -- --runInBand
npm run build
npm start
```

### 7. Database Migrations (Prisma + PostgreSQL)

Apply additive schema migrations forward-only (never run `migrate reset` against production):

```bash
npx prisma validate
npx prisma migrate deploy
npx prisma migrate status
```

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                  # Homepage (Hero, ProductDiagram, Products, About, CTA)
│   ├── layout.tsx                # Root metadata, smooth scroll, fonts
│   ├── globals.css               # Tailwind theme tokens & global styles
│   ├── about/page.tsx            # About page
│   ├── contact/page.tsx          # Contact & RFQ page
│   ├── products/                 # Product catalogue & /products/[slug] pages
│   ├── services/                 # Services overview & /services/[slug] pages
│   ├── api/chat/route.ts         # Chatbot retrieval + optional Gemini route
│   ├── api/leads/route.ts        # Lead enquiry API
│   ├── api/rfq/route.ts          # Request for quote API
│   ├── robots.txt/route.ts       # Dynamic robots.txt
│   └── sitemap.xml/route.ts      # Dynamic sitemap.xml
├── components/
│   ├── home/
│   │   ├── ProductDiagram.tsx        # Interactive 12-pin zoomable site diagram
│   │   ├── ProductDiagram.module.css # Scoped pin, tooltip & responsive card styles
│   │   └── scene-markup.ts           # Isometric animated SVG scene markup
│   ├── ChatWidget.tsx            # Bottom-right support & WhatsApp chatbot widget
│   ├── Navbar.tsx
│   ├── Hero.tsx
│   ├── Products.tsx
│   ├── Services.tsx
│   ├── ContactForm.tsx
│   └── OrderButtons.tsx          # Reusable Call + WhatsApp buttons
├── data/
│   └── hotspots.ts               # Typed hotspot coordinates, zones & product slugs
└── lib/
    ├── chatbot/
    │   ├── knowledge.ts          # Knowledge base builder (company, pages, products, services)
    │   ├── limits.ts             # Hashed-IP burst & daily AI quota (Upstash / in-memory)
    │   └── llm.ts                # Gemini @google/genai grounded answer adapter
    ├── about.ts                  # Shared About & Trust page content
    ├── home-content.ts           # Shared Homepage hero, featured & FAQ content
    ├── products.ts               # Product catalogue data
    ├── services.ts               # Service pages data
    ├── site-config.ts            # Brand name, phone, WhatsApp, Nepal details
    ├── prisma.ts                 # Optional Prisma client
    └── mail.ts                   # Optional Nodemailer helper
```

## Ordering Flow

1. **Call** — opens `tel:` link directly
2. **WhatsApp** — opens chat with a pre-filled order message
3. **Enquiry / RFQ form** — submits to `/api/leads` or `/api/rfq` (saved to DB if configured)

## Optional: Database & Email

For enquiry storage and email alerts, configure PostgreSQL and SMTP in `.env`:

```env
DATABASE_URL=postgresql://...
ADMIN_EMAIL=your@email.com
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
```

Then run forward-only migrations:

```bash
npx prisma migrate deploy
```

When neither PostgreSQL nor SMTP is configured, `/api/leads` and `/api/rfq` fail closed with HTTP `503`.

## Asset Security, Turnstile, SMTP & Content Security Policy

- **Signed Protected Assets (`src/lib/signed-assets.ts`):** Protected technical/DEA diagrams live outside `public/` under `assets/private/` (bundled via `outputFileTracingIncludes` for `/api/assets/[...slug]`) and require an independent `ASSET_SIGNING_SECRET` (`>= 32` high-entropy chars; never falls back to `ADMIN_SESSION_SECRET`). Protected UI routes (`/`, `/dea`) mint per-request signed URLs via `createSignedAssetUrl()`.
- **Cloudflare Turnstile:** Both `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are required together in `NODE_ENV=production` (missing or partial configuration fails closed with HTTP `503` and disables form submission). Local development without keys remains permitted for convenience unless a single key is set.
- **SMTP Delivery & Outbox Limitations (`src/lib/mail.ts`):** Uses explicit connect/greeting/socket timeouts and pooled transporter reuse. Transient retries execute **only** on proven pre-DATA errors (or explicit `4xx` responses); ambiguous post-DATA or unknown-phase timeouts are **not** retried to prevent duplicate emails. When PostgreSQL persistence succeeds and SMTP fails (`emailStatus: "failed"`), records are preserved in Postgres (`Lead` / `RfqRequest`), though automated background retries (a persistent `NotificationOutbox` table + scheduled worker or admin Resend endpoint) are not yet implemented.
- **PostgreSQL Pool Sizing (`src/lib/prisma.ts`):** Uses `max: 5`, `connectionTimeoutMillis: 5000`, `idleTimeoutMillis: 10000`, `allowExitOnIdle: true`, and an idle `pool.on("error")` listener suited to Neon's PgBouncer `-pooler` endpoint across serverless Vercel workers without exhausting database connections.
- **Content Security Policy rollout (`next.config.ts`):** All routes currently emit `Content-Security-Policy-Report-Only` with `script-src 'self' https://challenges.cloudflare.com`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self' data:`, `frame-src https://challenges.cloudflare.com`, `object-src 'none'`, and no `'unsafe-eval'`.
  1. **Expected Report-Only violations in staging:** Next.js App Router emits inline `self.__next_f.push(...)` RSC bootstrap scripts without a nonce, so `Content-Security-Policy-Report-Only` will flag those inline script elements until nonce propagation is wired.
  2. **Recommended Next.js 16.5.1 nonce transition (before enforcing `Content-Security-Policy`):**
     - Create `src/proxy.ts` generating a per-request cryptographic nonce (`crypto.randomUUID()`), setting `x-nonce` on forwarded request headers and emitting `Content-Security-Policy` with `script-src 'self' 'nonce-<nonce>' 'strict-dynamic' https://challenges.cloudflare.com`.
     - Read `(await headers()).get("x-nonce")` in dynamic `RootLayout` (note: per-request nonces require dynamic rendering; attach the nonce to `<TurnstileWidget>`/`<Script>` if needed, and verify Next.js automatically propagates `nonce` onto RSC inline chunks).
     - Validate zero violations across `/`, `/dea`, `/products/[slug]`, `/contact#rfq`, and `/admin` in staging before replacing `Content-Security-Policy-Report-Only`.
- Recommended Cloudflare Free-plan rules in front of deployment: enable **Bot Fight Mode**, add a **WAF Rate Limiting rule** on `/api/chat`, `/api/leads`, `/api/rfq`, and `/api/assets/*`, ensure directory listing is disabled on origin/static storage, and avoid caching `/admin/*` or `/api/*`.

## License

Copyright (c) 2026 Greenstar Suppliers. All rights reserved. See [LICENSE](./LICENSE) for details.
