"use client";

import { motion } from "framer-motion";
import {
  ShieldCheck,
  Truck,
  HeadphonesIcon,
  BadgeCheck,
  CheckCircle2,
  Award,
} from "lucide-react";
import { trustSectionContent } from "@/lib/about";

const iconMap = {
  badgeCheck: BadgeCheck,
  truck: Truck,
  headphones: HeadphonesIcon,
  shieldCheck: ShieldCheck,
};

const { badge, heading, description, trustPoints, certifications, metrics } =
  trustSectionContent;

export default function TrustSection() {
  return (
    <section id="trust" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="section-label mb-3 mx-auto w-fit">
            <Award className="h-3 w-3" />
            {badge}
          </div>
          <h2 className="text-3xl font-bold text-slate-900">
            {heading}
          </h2>
          <p className="text-slate-500 mt-3 text-sm leading-relaxed">
            {description}
          </p>
        </div>

        {/* Trust points grid */}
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

        {/* Metrics bar */}
        <div className="bg-green-800 rounded-xl p-8 grid grid-cols-2 md:grid-cols-4 gap-6 mb-10">
          {metrics.map((m) => (
            <div key={m.label} className="text-center">
              <div className="text-3xl font-extrabold text-white">{m.value}</div>
              <div className="text-xs text-green-200 mt-1">{m.label}</div>
            </div>
          ))}
        </div>

        {/* Certifications */}
        <div className="border border-slate-200 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="h-4 w-4 text-green-700" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-widest">
              Certifications & Standards
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            {certifications.map((cert) => (
              <span
                key={cert}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-slate-50 text-slate-600 text-xs font-semibold rounded"
              >
                <BadgeCheck className="h-3.5 w-3.5 text-green-600" />
                {cert}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
