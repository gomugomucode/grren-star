import { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import ContactForm from "@/components/ContactForm";
import RFQForm from "@/components/RFQForm";
import { products } from "@/lib/products";
import { servicePages } from "@/lib/services";
import { siteConfig } from "@/lib/site-config";
import { getTurnstileClientConfig } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Contact Us & Request a Quote | ${siteConfig.name}`,
  description:
    "Get in touch with Greenstar Suppliers for quick pricing enquiries, formal project RFQs, installation, and technical support across Nepal.",
  alternates: {
    canonical: new URL("/contact", siteConfig.siteUrl).toString(),
  },
};

export default function ContactPage() {
  const turnstileConfig = getTurnstileClientConfig();
  const rfqCategoryOptions = Array.from(
    new Set([
      ...products.map((product) => product.title),
      ...servicePages.map((service) => service.title),
      "Gate Fabrication & Installation",
      "Other / Not Listed",
    ])
  );

  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 overflow-x-hidden font-sans">
      <Navbar />

      <main className="flex-grow">
        <PageHeader
          badge="Let's Connect"
          title="Tell us what you need."
          subtitle="Call, WhatsApp, send a quick enquiry, or submit a formal project RFQ for quantity pricing and hardware schedules across Nepal."
        />

        <div className="bg-white border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="text-slate-400 uppercase tracking-wider">Jump to:</span>
            <Link
              href="#contact"
              className="rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-slate-700 hover:border-green-600 hover:text-green-700 transition-colors"
            >
              Quick Enquiry
            </Link>
            <Link
              href="#rfq"
              className="rounded-full border border-green-200 bg-green-50 px-4 py-1.5 text-green-800 hover:bg-green-700 hover:text-white transition-colors"
            >
              Request Formal Quote (RFQ)
            </Link>
          </div>
        </div>

        <ContactForm turnstileConfig={turnstileConfig} />
        <RFQForm
          categoryOptions={rfqCategoryOptions}
          turnstileConfig={turnstileConfig}
        />
      </main>

      <Footer />
    </div>
  );
}
