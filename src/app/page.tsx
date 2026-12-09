import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import ProductDiagram from "@/components/home/ProductDiagram";

import AboutSection from "@/components/AboutSection";
import BrandsStrip from "@/components/BrandsStrip";
import DeaSection from "@/components/DeaSection";
import Products from "@/components/Products";
import ContactCTA from "@/components/ContactCTA";
import Footer from "@/components/Footer";
import { homepageFaqs } from "@/lib/home-content";
import { products } from "@/lib/products";
import { siteConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrance Automation Nepal | Gate Motors, Boom Barriers & Home Automation",
  description:
    "Greenstar Suppliers delivers entrance automation, gate motors, boom barriers, rolling shutters, and home automation across Nepal. Call or WhatsApp for fast pricing, delivery, and installation support.",
  alternates: {
    canonical: new URL("/", siteConfig.siteUrl).toString(),
  },
  openGraph: {
    title: "Entrance Automation Nepal | Greenstar Suppliers",
    description:
      "Order gate motors, boom barriers, rolling shutters, and smart home automation across Nepal from Butwal-based Greenstar Suppliers.",
    url: new URL("/", siteConfig.siteUrl),
    siteName: siteConfig.name,
    type: "website",
    images: [siteConfig.logo],
  },
  twitter: {
    card: "summary_large_image",
    title: "Entrance Automation Nepal | Greenstar Suppliers",
    description:
      "Order gate motors, boom barriers, rolling shutters, and smart home automation across Nepal from Butwal-based Greenstar Suppliers.",
    images: [siteConfig.logo],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const homepageJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: siteConfig.siteUrl,
    logo: siteConfig.logo,
    sameAs: [],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: siteConfig.phone,
        contactType: "customer service",
        areaServed: "NP",
      },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: siteConfig.name,
    image: [siteConfig.logo],
    telephone: siteConfig.phone,
    email: siteConfig.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: siteConfig.address.full,
      addressLocality: siteConfig.address.city,
      addressRegion: siteConfig.address.region,
      addressCountry: siteConfig.address.country,
    },
    url: siteConfig.siteUrl,
    priceRange: "$$",
    openingHours: siteConfig.businessHours,
    areaServed: [siteConfig.coverage],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: homepageFaqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer,
      },
    })),
  },
];

export default function Home() {
  const featuredProducts = products
    .slice(0, 3)
    .map(({ slug, image, title, description }) => ({
      slug,
      image,
      title,
      description,
    }));

  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 overflow-x-hidden font-sans">
      <Navbar />

      <main className="flex-grow">
        <Hero />
        <ProductDiagram />
        <DeaSection />
        <Products limit={3} items={featuredProducts} totalCount={products.length} />
        <BrandsStrip />
        <AboutSection />
        <ContactCTA />
      </main>

      <Footer />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homepageJsonLd) }}
      />
    </div>
  );
}
