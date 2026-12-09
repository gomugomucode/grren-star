"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Lock } from "lucide-react";

export default function AdminLoginForm({
  isConfigured,
  onSuccessNavigate,
}: {
  isConfigured: boolean;
  onSuccessNavigate?: (path: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isConfigured || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);
    let redirected = false;
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(result.message || "Sign in failed.");
        return;
      }

      setPassword("");
      redirected = true;
      if (onSuccessNavigate) {
        onSuccessNavigate("/admin");
      } else {
        window.location.assign("/admin");
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      if (!redirected) {
        setIsSubmitting(false);
      }
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-700 mb-5">
        <Lock className="h-5 w-5" />
      </div>

      <h1 className="text-2xl font-bold text-slate-900">Greenstar Admin</h1>
      <p className="mt-1.5 text-sm text-slate-600">
        Sign in to view and manage customer leads and RFQ requests.
      </p>

      {!isConfigured ? (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Admin authentication is not configured. Set{" "}
          <code className="font-mono text-xs">ADMIN_SESSION_SECRET</code> and{" "}
          <code className="font-mono text-xs">ADMIN_PASSWORD_HASH</code> (or{" "}
          <code className="font-mono text-xs">ADMIN_PASSWORD</code>) in the server environment.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Admin Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || password.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-green-700 disabled:bg-slate-400 px-5 py-3 text-sm font-bold text-white transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-slate-100 text-center">
        <Link
          href="/"
          prefetch={false}
          className="text-xs font-semibold text-slate-500 hover:text-green-700"
        >
          Return to Greenstar Suppliers website
        </Link>
      </div>
    </div>
  );
}
