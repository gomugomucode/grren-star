import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  Phone,
  Tag,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { brands, getBrandBySlug, getDealerStatusLabel } from "@/data/brands";
import { products } from "@/lib/products";
import { getTelLink, getWhatsAppLink, siteConfig } from "@/lib/site-config";

type BrandPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return brands.map((brand) => ({ slug: brand.slug }));
}

export async function generateMetadata({ params }: BrandPageProps): Promise<Metadata> {
  const { slug } = await params;
  const brand = getBrandBySlug(slug);

  if (!brand) {
    return {};
  }

  const brandDisplayName =
    brand.name.trim() ||
    `${brand.slug.charAt(0).toUpperCase()}${brand.slug.slice(1)}`;

  return {
    title: `${brandDisplayName} Automation Systems | ${siteConfig.name}`,
    description: brand.description,
    alternates: {
      canonical: new URL(`/brands/${brand.slug}`, siteConfig.siteUrl).toString(),
    },
    openGraph: {
      title: `${brandDisplayName} | ${siteConfig.name}`,
      description: brand.description,
      url: new URL(`/brands/${brand.slug}`, siteConfig.siteUrl),
      siteName: siteConfig.name,
      type: "website",
      images: [brand.logoAllowed && brand.logo ? brand.logo : siteConfig.logo],
    },
  };
}

export default async function BrandDetailPage({ params }: BrandPageProps) {
  const { slug } = await params;
  const brand = getBrandBySlug(slug);

  if (!brand) {
    notFound();
  }

  const brandDisplayName =
    brand.name.trim() ||
    `${brand.slug.charAt(0).toUpperCase()}${brand.slug.slice(1)}`;
  const brandProducts = products.filter((product) => product.brandSlug === brand.slug);
  const statusLabel = getDealerStatusLabel(brand.dealerStatus);
  const whatsappMessage = `Hello ${siteConfig.name}, I would like pricing and availability for ${brandDisplayName} automation products.`;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 font-sans">
      <Navbar />

      <main className="flex-grow">
        <section className="bg-slate-50 pt-28 sm:pt-32 lg:pt-36 pb-12 lg:pb-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm font-medium text-slate-500 mb-8"
            >
              <Link href="/" className="hover:text-green-700 transition-colors">
                Home
              </Link>
              <ChevronRight className="h-3 w-3" />
              <Link href="/brands" className="hover:text-green-700 transition-colors">
                Brands
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-slate-900">{brandDisplayName}</span>
            </nav>

            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 border border-green-200 text-xs font-bold text-green-800">
                  <Tag className="h-3.5 w-3.5" />
                  {statusLabel}
                </span>
                {brand.dealerSince ? (
                  <span className="text-xs font-semibold text-slate-500">
                    Since {brand.dealerSince}
                  </span>
                ) : null}
                {brand.country ? (
                  <span className="text-xs font-semibold text-slate-500">
                    Origin: {brand.country}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {brand.logoAllowed && brand.logo ? (
                  <Image
                    src={brand.logo}
                    alt={`${brand.name} logo`}
                    width={140}
                    height={52}
                    className="h-12 w-auto object-contain"
                  />
                ) : null}
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">
                  {brand.name}
                </h1>
              </div>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 font-light">
                {brand.description}
              </p>

              {brand.territoryNote ? (
                <p className="mt-3 text-sm text-slate-500 leading-relaxed">
                  {brand.territoryNote}
                </p>
              ) : null}

              {brand.officialUrl ? (
                <div className="mt-6">
                  <a
                    href={brand.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:border-green-600 hover:text-green-700 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors"
                  >
                    Visit official {brand.name} website
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="py-14 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-6">
              {brand.name} systems at {siteConfig.shortName}
            </h2>

            {brandProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {brandProducts.map((product) => (
                  <Link
                    key={product.slug}
                    href={`/products/${product.slug}`}
                    className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:border-green-300 hover:shadow-md transition-all flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100">
                      <Image
                        src={product.image}
                        alt={product.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 group-hover:text-green-700 transition-colors">
                          {product.title}
                        </h3>
                        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                          {product.description}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
                        View system details
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Specific {brand.name} model allocations are matched to each site on request. Browse our system categories or contact our team directly for availability and compatible kits.
                </p>
                <div className="mt-4">
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700 hover:text-green-800 transition-colors"
                  >
                    Browse all automation systems
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="bg-slate-50 py-14 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Request pricing or compatibility advice for {brand.name}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-600">
                  Call or message our team in {siteConfig.address.city} for stock availability and delivery across {siteConfig.coverage}.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a
                  href={getTelLink()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 px-5 py-3.5 text-sm font-bold text-white transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  Call {siteConfig.phoneDisplay}
                </a>
                <a
                  href={getWhatsAppLink(whatsappMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb855] px-5 py-3.5 text-sm font-bold text-white transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp now
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Link
            href="/brands"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-green-700 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to all brands
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
