import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Page Not Found | ${siteConfig.name}`,
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 font-sans">
      <Navbar />
      <main className="flex-grow flex items-center justify-center px-4 py-28">
        <div className="max-w-lg text-center space-y-5">
          <p className="text-xs font-bold uppercase tracking-widest text-green-700">
            404 — Page Not Found
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
            We couldn&apos;t find that page
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            The page you requested may have moved or is unavailable. Explore our entrance
            automation catalog or contact our team directly.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="rounded-xl bg-green-700 hover:bg-green-800 px-5 py-2.5 text-sm font-bold text-white transition-colors"
            >
              Back to Home
            </Link>
            <Link
              href="/products"
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors"
            >
              Browse Products
            </Link>
            <Link
              href="/contact"
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
