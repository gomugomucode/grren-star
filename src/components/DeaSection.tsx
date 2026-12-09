import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Cpu, Lock } from "lucide-react";
import { deaData, type DeaDiagram } from "@/data/dea";
import { createSignedAssetUrl } from "@/lib/signed-assets";
import DeaSpecsTable from "@/components/DeaSpecsTable";

function DiagramCard({
  diagram,
  signedSrc,
  aspectClass,
  sizes,
}: {
  diagram: DeaDiagram;
  signedSrc: string | null;
  aspectClass: string;
  sizes: string;
}) {
  return (
    <Link
      href="/dea"
      className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:border-green-300 hover:shadow-md transition-all flex flex-col"
    >
      <div className={`relative ${aspectClass} bg-slate-50 border-b border-slate-100 p-3`}>
        {signedSrc ? (
          <Image
            src={signedSrc}
            alt={diagram.alt}
            fill
            unoptimized
            className="object-contain p-2 group-hover:scale-[1.02] transition-transform duration-300"
            sizes={sizes}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center px-4 text-slate-500">
            <Lock className="h-5 w-5 text-slate-400" />
            <span className="text-xs font-medium">
              Protected diagram unavailable (asset signing unconfigured)
            </span>
          </div>
        )}
      </div>
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900 group-hover:text-green-700 transition-colors">
            {diagram.title}
          </h3>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {diagram.caption}
          </p>
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
          Explore details
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

export default function DeaSection() {
  return (
    <section id="dea" className="py-16 lg:py-24 bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-4 mb-3">
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                <Image
                  src={deaData.logo.src}
                  alt={deaData.logo.alt}
                  width={96}
                  height={56}
                  className="h-10 w-auto object-contain"
                />
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="h-px w-8 bg-green-600 block" />
                <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase">
                  DEA Automation
                </p>
              </div>
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              {deaData.title}{" "}
              <span className="text-slate-400 font-light">({deaData.model})</span>
            </h2>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              {deaData.summary}
            </p>
          </div>

          <div className="shrink-0">
            <Link
              href="/dea"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 px-6 py-3.5 text-sm font-bold text-white transition-colors shadow-sm"
            >
              <Cpu className="h-4 w-4" />
              Explore DEA System
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-10">
          {deaData.highlights.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {item.label}
              </p>
              <p className="mt-1 text-sm sm:text-base font-bold text-slate-900">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {deaData.diagrams.map((diagram) => (
            <DiagramCard
              key={diagram.id}
              diagram={diagram}
              signedSrc={createSignedAssetUrl(diagram.privatePath)}
              aspectClass="aspect-[16/10]"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            />
          ))}
        </div>

        <div className="mt-10">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-slate-900">
              {deaData.specificationsMeta.title}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {deaData.specificationsMeta.caption}
            </p>
          </div>
          <DeaSpecsTable />
        </div>
      </div>
    </section>
  );
}
