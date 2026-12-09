import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Lock,
  MessageCircle,
  Phone,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DeaSpecsTable from "@/components/DeaSpecsTable";
import { deaData } from "@/data/dea";
import { createSignedAssetUrl } from "@/lib/signed-assets";
import { getTelLink, getWhatsAppLink, siteConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${deaData.title} (${deaData.model}) | ${siteConfig.name}`,
  description: deaData.summary,
  alternates: {
    canonical: new URL("/dea", siteConfig.siteUrl).toString(),
  },
  openGraph: {
    title: `${deaData.title} (${deaData.model}) | ${siteConfig.name}`,
    description: deaData.summary,
    url: new URL("/dea", siteConfig.siteUrl),
    siteName: siteConfig.name,
    type: "website",
    images: [deaData.logo.src],
  },
};

export default function DeaPage() {
  const motorDiagram = deaData.diagrams[0];
  const controlBoardDiagram = deaData.diagrams[1];
  const wiringDiagram = deaData.diagrams[2];
  const dimensionsDiagram = deaData.diagrams[3];

  const motorDiagramSrc = createSignedAssetUrl(motorDiagram.privatePath);
  const controlBoardDiagramSrc = createSignedAssetUrl(controlBoardDiagram.privatePath);
  const wiringDiagramSrc = createSignedAssetUrl(wiringDiagram.privatePath);
  const dimensionsDiagramSrc = createSignedAssetUrl(dimensionsDiagram.privatePath);
  const productImageSrc = createSignedAssetUrl(deaData.productImage.privatePath);
  const whatsappMessage = `Hello ${siteConfig.name}, I would like pricing and availability for the ${deaData.title} (${deaData.model}).`;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 font-sans">
      <Navbar />

      <main className="flex-grow">
        {/* Hero */}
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
              <span className="text-slate-900">DEA</span>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm">
                    <Image
                      src={deaData.logo.src}
                      alt={deaData.logo.alt}
                      width={110}
                      height={64}
                      className="h-11 w-auto object-contain"
                    />
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-50 border border-green-200 text-xs font-bold text-green-800 uppercase tracking-widest">
                    <Cpu className="h-3.5 w-3.5" />
                    {deaData.model}
                  </div>
                </div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
                  {deaData.title}
                </h1>
                <p className="mt-3 text-base sm:text-lg font-medium text-green-800">
                  {deaData.subtitle}
                </p>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
                  {deaData.summary}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  {deaData.highlights.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {item.label}
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={getTelLink()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 px-5 py-3 text-sm font-bold text-white transition-colors"
                  >
                    <Phone className="h-4 w-4" />
                    Call {siteConfig.phoneDisplay}
                  </a>
                  <a
                    href={getWhatsAppLink(whatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb855] px-5 py-3 text-sm font-bold text-white transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp for Quote
                  </a>
                </div>
              </div>

              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg p-3">
                {motorDiagramSrc ? (
                  <Image
                    src={motorDiagramSrc}
                    alt={motorDiagram.alt}
                    fill
                    unoptimized
                    priority
                    className="object-contain p-3"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center px-6 text-slate-500">
                    <Lock className="h-6 w-6 text-slate-400" />
                    <span className="text-xs font-medium">
                      Protected diagram unavailable until ASSET_SIGNING_SECRET is configured.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Motor Components Overview */}
        <section className="py-14 lg:py-20 border-t border-slate-100">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase mb-2">
                Operator Anatomy
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {motorDiagram.title}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                {motorDiagram.caption}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {deaData.motorFeatures.map((feature) => (
                <div
                  key={feature.name}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <h3 className="text-sm font-bold text-slate-900">{feature.name}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {feature.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Control Board Overview */}
        <section className="py-14 lg:py-20 bg-slate-50 border-y border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:items-start">
              <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-white">
                  {controlBoardDiagramSrc ? (
                    <Image
                      src={controlBoardDiagramSrc}
                      alt={controlBoardDiagram.alt}
                      fill
                      unoptimized
                      className="object-contain p-2"
                      sizes="(max-width: 1024px) 100vw, 52vw"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center px-6 text-slate-500">
                      <Lock className="h-6 w-6 text-slate-400" />
                      <span className="text-xs font-medium">
                        Protected diagram unavailable until ASSET_SIGNING_SECRET is configured.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase mb-2">
                  Control Electronics
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  {controlBoardDiagram.title}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {controlBoardDiagram.caption}
                </p>

                <ul className="mt-5 space-y-2.5">
                  {deaData.controlBoardSpecs.map((spec) => (
                    <li
                      key={spec}
                      className="flex items-start gap-2.5 text-sm font-medium text-slate-800"
                    >
                      <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {deaData.controlBoardCallouts.map((callout) => (
                    <div
                      key={callout.name}
                      className="rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                        {callout.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        {callout.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Wiring Example */}
        <section className="py-14 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase mb-2">
                Installation Layout
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {wiringDiagram.title}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                {wiringDiagram.caption}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8 items-start">
              <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm">
                <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl bg-white">
                  {wiringDiagramSrc ? (
                    <Image
                      src={wiringDiagramSrc}
                      alt={wiringDiagram.alt}
                      fill
                      unoptimized
                      className="object-contain p-2"
                      sizes="(max-width: 1024px) 100vw, 60vw"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center px-6 text-slate-500">
                      <Lock className="h-6 w-6 text-slate-400" />
                      <span className="text-xs font-medium">
                        Protected diagram unavailable until ASSET_SIGNING_SECRET is configured.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                        Ref
                      </th>
                      <th scope="col" className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                        Component
                      </th>
                      <th scope="col" className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                        Diagram Note
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {deaData.wiringLegend.map((item) => (
                      <tr key={item.code}>
                        <th scope="row" className="px-4 py-3 text-sm font-bold text-green-700">
                          {item.code}
                        </th>
                        <td className="px-4 py-3 text-sm font-medium text-slate-900">
                          {item.component}
                        </td>
                        <td className="px-4 py-3 text-xs sm:text-sm text-slate-600">
                          {item.cableNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Dimensions */}
        <section className="py-14 lg:py-20 bg-slate-50 border-t border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase mb-2">
                Physical Dimensions
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {dimensionsDiagram.title}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                {dimensionsDiagram.caption}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              {deaData.dimensionsSummary.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3.5"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {item.label}
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6 items-stretch">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm flex items-center justify-center">
                <div className="relative aspect-[3/4] w-full max-w-[300px] overflow-hidden rounded-xl bg-white">
                  {productImageSrc ? (
                    <Image
                      src={productImageSrc}
                      alt={deaData.productImage.alt}
                      fill
                      unoptimized
                      className="object-contain p-2"
                      sizes="(max-width: 1024px) 100vw, 320px"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center px-4 text-slate-500">
                      <Lock className="h-6 w-6 text-slate-400" />
                      <span className="text-xs font-medium">
                        Protected image unavailable until ASSET_SIGNING_SECRET is configured.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 shadow-sm">
                <div className="relative aspect-[1/1] sm:aspect-[11/10] w-full overflow-hidden rounded-xl bg-white">
                  {dimensionsDiagramSrc ? (
                    <Image
                      src={dimensionsDiagramSrc}
                      alt={dimensionsDiagram.alt}
                      fill
                      unoptimized
                      className="object-contain p-2"
                      sizes="(max-width: 1024px) 100vw, 55vw"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center px-6 text-slate-500">
                      <Lock className="h-6 w-6 text-slate-400" />
                      <span className="text-xs font-medium">
                        Protected diagram unavailable until ASSET_SIGNING_SECRET is configured.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Technical Specifications */}
        <section className="py-14 lg:py-20 border-t border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase mb-2">
                Technical Data
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {deaData.specificationsMeta.title}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                {deaData.specificationsMeta.caption}
              </p>
            </div>

            <DeaSpecsTable />
          </div>
        </section>

        {/* Bottom CTA & Back */}
        <section className="bg-slate-50 border-t border-slate-200 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Need {deaData.model} pricing or site wiring guidance?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Contact {siteConfig.name} in {siteConfig.address.city} for availability and installation support across {siteConfig.coverage}.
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
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-green-700 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <Link
            href="/products/automatic-sliding-gate"
            className="text-sm font-semibold text-green-700 hover:text-green-800 transition-colors"
          >
            View Automatic Sliding Gate guide →
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
