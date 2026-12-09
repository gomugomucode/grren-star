import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink, MessageCircle, Phone, Tag } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import { brands, getDealerStatusLabel } from "@/data/brands";
import { products } from "@/lib/products";
import { getTelLink, getWhatsAppLink, siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Brands We Supply | ${siteConfig.name}`,
  description: `Explore the automation brands supplied by ${siteConfig.name} across Nepal, including Ditec and Omkar.`,
  alternates: {
    canonical: new URL("/brands", siteConfig.siteUrl).toString(),
  },
  openGraph: {
    title: `Brands We Supply | ${siteConfig.name}`,
    description: `Explore automation brands supplied by ${siteConfig.name} across Nepal.`,
    url: new URL("/brands", siteConfig.siteUrl),
    siteName: siteConfig.name,
    type: "website",
    images: [siteConfig.logo],
  },
};

export default function BrandsPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 overflow-x-hidden font-sans">
      <Navbar />

      <main className="flex-grow">
        <PageHeader
          badge="Supplied Brands"
          title="Brands We Supply"
          subtitle="Browse automation brands supplied by Greenstar Suppliers for residential, commercial, and industrial sites across Nepal."
        />

        <section className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {brands.map((brand) => {
                const brandDisplayName =
                  brand.name.trim() ||
                  `${brand.slug.charAt(0).toUpperCase()}${brand.slug.slice(1)}`;
                const brandProducts = products.filter(
                  (product) => product.brandSlug === brand.slug
                );

                return (
                  <article
                    key={brand.slug}
                    className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm hover:border-green-300 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                          {brand.logoAllowed && brand.logo ? (
                            <Image
                              src={brand.logo}
                              alt={`${brandDisplayName} logo`}
                              width={112}
                              height={40}
                              className="h-10 w-auto object-contain"
                            />
                          ) : null}
                          <h2 className="text-2xl font-bold text-slate-900">
                            {brand.name}
                          </h2>
                        </div>

                        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1 text-xs font-semibold text-green-800">
                          <Tag className="h-3.5 w-3.5" />
                          {getDealerStatusLabel(brand.dealerStatus)}
                        </span>
                      </div>

                      {brand.country || brand.dealerSince ? (
                        <p className="text-xs font-medium text-slate-500 mb-3">
                          {[
                            brand.country ? `Origin: ${brand.country}` : null,
                            brand.dealerSince ? `Supplied since ${brand.dealerSince}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}

                      <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                        {brand.description}
                      </p>

                      {brand.territoryNote ? (
                        <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                          {brand.territoryNote}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <Link
                        href={`/brands/${brand.slug}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                      >
                        View {brandDisplayName}
                        {brandProducts.length + (brand.models?.length ?? 0) > 0
                          ? ` (${brandProducts.length + (brand.models?.length ?? 0)})`
                          : ""}
                        <ArrowRight className="h-4 w-4" />
                      </Link>

                      {brand.officialUrl ? (
                        <a
                          href={brand.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-green-700 transition-colors"
                        >
                          Official website
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-14 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Looking for a specific brand model or spare part?
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Call or WhatsApp our team in {siteConfig.address.city} to confirm stock, compatibility, and delivery across {siteConfig.coverage}.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a
                  href={getTelLink()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 px-5 py-3 text-sm font-bold text-white transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  Call {siteConfig.phoneDisplay}
                </a>
                <a
                  href={getWhatsAppLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb855] px-5 py-3 text-sm font-bold text-white transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp now
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
