"use client";

import { motion } from "framer-motion";
import {
  ShieldCheck,
  Truck,
  HeadphonesIcon,
  BadgeCheck,
  CheckCircle2,
  Building2,
} from "lucide-react";
import { trustSectionContent } from "@/lib/about";
import { siteConfig } from "@/lib/site-config";

const iconMap = {
  badgeCheck: BadgeCheck,
  truck: Truck,
  headphones: HeadphonesIcon,
  shieldCheck: ShieldCheck,
};

const { badge, heading, description, trustPoints } = trustSectionContent;

export default function TrustSection() {
  const { company } = siteConfig;

  const companyDetails: { label: string; value: string }[] = [
    ...(company.legalName ? [{ label: "Legal Name", value: company.legalName }] : []),
    ...(company.foundedYear
      ? [{ label: "Founded", value: String(company.foundedYear) }]
      : []),
    {
      label: "Address",
      value: company.address || siteConfig.address.full,
    },
    ...(company.panNumber && company.showPanPublicly
      ? [{ label: "PAN / Registration", value: company.panNumber }]
      : []),
    { label: "Coverage", value: siteConfig.coverage },
    { label: "Phone", value: siteConfig.phoneDisplay },
    { label: "Email", value: siteConfig.email },
  ];

  return (
    <section id="trust" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="section-label mb-3 mx-auto w-fit">
            <Building2 className="h-3 w-3" />
            {badge}
          </div>
          <h2 className="text-3xl font-bold text-slate-900">{heading}</h2>
          <p className="text-slate-500 mt-3 text-sm leading-relaxed">{description}</p>
        </div>

        {/* Support points grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-14">
          {trustPoints.map((point, i) => {
            const Icon = iconMap[point.iconKey];
            return (
              <motion.div
                key={point.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="industrial-card p-7 flex gap-5"
              >
                <div className="flex-shrink-0 w-11 h-11 rounded-lg bg-green-50 border border-green-200 flex items-center justify-center text-green-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base mb-2">{point.title}</h3>
                  <p className="text-sm text-slate-500 leading-relaxed mb-4">{point.description}</p>
                  <ul className="space-y-1.5">
                    {point.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600 flex-shrink-0" />
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Neutral Company Profile driven by site-config.ts */}
        <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-slate-50/70">
          <div className="flex items-center gap-2 mb-5">
            <Building2 className="h-4 w-4 text-green-700" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-widest">
              Company Information
            </span>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {companyDetails.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-200 bg-white px-4 py-3.5"
              >
                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {item.label}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-slate-800 break-words">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          {company.warrantyText ? (
            <div className="mt-5 rounded-lg border border-slate-200 bg-white px-4 py-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Warranty Information
              </p>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                {company.warrantyText}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
