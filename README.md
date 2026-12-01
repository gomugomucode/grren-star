# Greenstar Suppliers

A Next.js website for **Greenstar Suppliers** — entrance and home automation product supply across **Nepal**. Customers can explore an interactive animated site diagram, browse products and services, submit enquiries or RFQs, **call to order**, or **WhatsApp to order**.

## Features

- **Interactive Animated Site Diagram** on the homepage (`Automation for every entry point`) featuring a 12-point SMIL-animated isometric compound, area filter chips, hover/focus tooltips, click-to-zoom inspection cards with `Esc` / background reset, and Pause/Play motion toggle
- **Hero Showcase** for entrance, gate, boom barrier, and garage automation systems
- **Product Catalogue & Detail Pages** (`/products` and `/products/[slug]`) covering 12 automation & safety systems with per-product **Call** and **WhatsApp** order buttons
- **Service Pages** (`/services` and `/services/[slug]`) for local expertise across Nepal
- **Floating WhatsApp Button** on every page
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

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Typecheck, lint, and production build

```bash
npx tsc --noEmit
npm run lint
npm run build
npm start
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
│   ├── api/leads/route.ts        # Lead enquiry API
│   ├── api/rfq/route.ts          # Request for quote API
│   ├── robots.txt/route.ts       # Dynamic robots.txt
│   └── sitemap.xml/route.ts      # Dynamic sitemap.xml
├── components/
│   ├── home/
│   │   ├── ProductDiagram.tsx        # Interactive 12-pin zoomable site diagram
│   │   ├── ProductDiagram.module.css # Scoped pin, tooltip & responsive card styles
│   │   └── scene-markup.ts           # Isometric animated SVG scene markup
│   ├── Navbar.tsx
│   ├── Hero.tsx
│   ├── Products.tsx
│   ├── Services.tsx
│   ├── ContactForm.tsx
│   ├── OrderButtons.tsx          # Reusable Call + WhatsApp buttons
│   └── WhatsAppFloat.tsx         # Fixed WhatsApp order button
├── data/
│   └── hotspots.ts               # Typed hotspot coordinates, zones & product slugs
└── lib/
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

Then run:

```bash
npx prisma migrate dev
```

If the database is not configured, the API still returns success and logs enquiries to the console.

## License

Copyright (c) 2026 Greenstar Suppliers. All rights reserved. See [LICENSE](./LICENSE) for details.
