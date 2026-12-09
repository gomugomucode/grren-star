"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(`[AppError] Unexpected UI boundary error${error.digest ? ` (${error.digest})` : ""}`);
  }, [error]);

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-20 font-sans">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-red-700">
          Something went wrong
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Unable to load this page right now
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Please try again or return to the homepage. If the issue persists, contact Greenstar
          Suppliers directly by phone or WhatsApp.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-green-700 hover:bg-green-800 px-5 py-2.5 text-sm font-bold text-white transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors"
          >
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}
