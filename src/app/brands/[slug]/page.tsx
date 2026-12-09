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
import { deaData } from "@/data/dea";
import { products } from "@/lib/products";
import { createSignedAssetUrl } from "@/lib/signed-assets";
import { getTelLink, getWhatsAppLink, siteConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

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
  const brandModels = brand.models ?? [];
  const statusLabel = getDealerStatusLabel(brand.dealerStatus);
  const whatsappMessage = `Hello ${siteConfig.name}, I would like pricing and availability for ${brandDisplayName} automation products.`;

  const isDea = brand.slug === "dea";
  const deaMotorSrc = isDea ? createSignedAssetUrl(deaData.productImage.privatePath) : null;
  const deaDiagrams = isDea
    ? deaData.diagrams.map((diagram) => ({
        ...diagram,
        signedSrc: createSignedAssetUrl(diagram.privatePath),
      }))
    : [];
  const deaDimensionsDiagram = deaDiagrams.find((d) => d.id === "dimensions");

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
                    alt={`${brandDisplayName} logo`}
                    width={140}
                    height={52}
                    style={{ width: "auto" }}
                    className="h-12 object-contain"
                  />
                ) : null}
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">
                  {brandDisplayName}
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

              <div className="mt-6 flex flex-wrap gap-3">
                {brand.officialUrl ? (
                  <a
                    href={brand.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:border-green-600 hover:text-green-700 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors"
                  >
                    Visit official {brandDisplayName} website
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : null}
                {isDea ? (
                  <Link
                    href="/dea"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                  >
                    Explore full DEA specs &amp; wiring
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {isDea ? (
          <section className="py-14 lg:py-20 border-t border-slate-200 bg-white">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-8">
                <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase mb-2">
                  Motor &amp; Dimensions
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  DEA Motor Unit &amp; Physical Dimensions
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-600">
                  Italian-made 24V DC sliding gate operator unit, mounting plate footprint, and
                  concrete foundation measurements.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                {deaData.dimensionsSummary.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6 items-stretch mb-8">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm flex flex-col items-center justify-center">
                  <div className="relative aspect-[3/4] w-full max-w-[300px] overflow-hidden rounded-xl bg-white">
                    {deaMotorSrc ? (
                      <Image
                        src={deaMotorSrc}
                        alt={deaData.productImage.alt}
                        fill
                        unoptimized
                        className="object-contain p-2"
                        sizes="(max-width: 1024px) 100vw, 320px"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-center px-4 text-slate-500">
                        <span className="text-xs font-medium">
                          DEA motor image unavailable until ASSET_SIGNING_SECRET is configured.
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="mt-3 text-xs font-semibold text-slate-700 text-center">
                    {deaData.title} ({deaData.model})
                  </p>
                </div>

                {deaDimensionsDiagram ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm flex flex-col justify-between">
                    <div className="relative aspect-[11/10] w-full overflow-hidden rounded-xl bg-white">
                      {deaDimensionsDiagram.signedSrc ? (
                        <Image
                          src={deaDimensionsDiagram.signedSrc}
                          alt={deaDimensionsDiagram.alt}
                          fill
                          unoptimized
                          className="object-contain p-2"
                          sizes="(max-width: 1024px) 100vw, 55vw"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-center px-4 text-slate-500">
                          <span className="text-xs font-medium">
                            DEA dimensions diagram unavailable until ASSET_SIGNING_SECRET is configured.
                          </span>
                        </div>
                      )}
                    </div>
                    <p className="mt-3 text-xs font-semibold text-slate-700">
                      {deaDimensionsDiagram.title} — {deaDimensionsDiagram.caption}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {deaDiagrams
                  .filter((diagram) => diagram.id !== "dimensions")
                  .map((diagram) => (
                    <div
                      key={diagram.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden shadow-sm flex flex-col"
                    >
                      <div className="relative aspect-[16/10] bg-white border-b border-slate-200 p-2">
                        {diagram.signedSrc ? (
                          <Image
                            src={diagram.signedSrc}
                            alt={diagram.alt}
                            fill
                            unoptimized
                            className="object-contain p-2"
                            sizes="(max-width: 768px) 100vw, 33vw"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-center px-4 text-slate-500">
                            <span className="text-xs font-medium">
                              DEA diagram unavailable until ASSET_SIGNING_SECRET is configured.
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-bold text-slate-900">{diagram.title}</h3>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {diagram.caption}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </section>
        ) : null}

        <section className="py-14 lg:py-20 border-t border-slate-100">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-6">
              {brandDisplayName} systems &amp; models at {siteConfig.shortName}
            </h2>

            {brandModels.length > 0 || brandProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {brandModels.map((model) => (
                  <Link
                    key={model.name}
                    href={model.href}
                    className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:border-green-300 hover:shadow-md transition-all flex flex-col"
                  >
                    {model.image ? (
                      <div
                        className={`relative aspect-[4/3] ${
                          model.image.startsWith("/brands/")
                            ? "bg-white border-b border-slate-100"
                            : "bg-slate-100"
                        }`}
                      >
                        <Image
                          src={model.image}
                          alt={model.name}
                          fill
                          className={`${
                            model.image.startsWith("/brands/")
                              ? "object-contain p-3"
                              : "object-cover"
                          } group-hover:scale-105 transition-transform duration-500`}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                      </div>
                    ) : null}
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-green-700 mb-1">
                          {model.category}
                        </p>
                        <h3 className="text-lg font-bold text-slate-900 group-hover:text-green-700 transition-colors">
                          {model.name}
                        </h3>
                        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                          {model.summary}
                        </p>
                        {model.specs && model.specs.length > 0 ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {model.specs.map((spec) => (
                              <span
                                key={spec}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {spec}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
                        {isDea ? "Explore DEA specifications" : "View system category"}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                ))}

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
                  Specific {brandDisplayName} model allocations are matched to each site on request. Browse our system categories or contact our team directly for availability and compatible kits.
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
                  Request pricing or compatibility advice for {brandDisplayName}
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
