import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Tag } from "lucide-react";
import { brands, getDealerStatusLabel } from "@/data/brands";
import { products } from "@/lib/products";

export default function BrandsStrip({
  heading = "Brands we supply",
  className = "bg-slate-50 border-y border-slate-200",
}: {
  heading?: string;
  className?: string;
}) {
  return (
    <section id="brands" className={`py-16 lg:py-20 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 mb-3">
              <span className="h-px w-8 bg-green-600 block" />
              <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase">
                Brands
              </p>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {heading}
            </h2>
          </div>

          <Link
            href="/brands"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700 hover:text-green-800 transition-colors"
          >
            View all brands
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {brands.map((brand) => {
            const productCount =
              products.filter((product) => product.brandSlug === brand.slug).length +
              (brand.models?.length ?? 0);

            return (
              <Link
                key={brand.slug}
                href={`/brands/${brand.slug}`}
                className="group rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm hover:border-green-300 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      {brand.logoAllowed && brand.logo ? (
                        <Image
                          src={brand.logo}
                          alt={`${brand.name} logo`}
                          width={96}
                          height={36}
                          className="h-9 w-auto object-contain"
                        />
                      ) : null}
                      <h3 className="text-xl font-bold text-slate-900 group-hover:text-green-700 transition-colors">
                        {brand.name}
                      </h3>
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1 text-xs font-semibold text-green-800">
                      <Tag className="h-3 w-3" />
                      {getDealerStatusLabel(brand.dealerStatus)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {brand.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>
                    {productCount > 0
                      ? `${productCount} ${productCount === 1 ? "system" : "systems"} listed`
                      : "Details & supply availability"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-green-700 group-hover:translate-x-0.5 transition-transform">
                    Explore {brand.name}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
