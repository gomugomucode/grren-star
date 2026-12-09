"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ShieldCheck } from "lucide-react";
import type { TurnstileMisconfigurationReason } from "@/lib/turnstile";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: (errorCode?: string) => void;
          "timeout-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile can only load in a browser."));
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          turnstileScriptPromise = null;
          reject(new Error("Unable to load Cloudflare Turnstile script."));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        turnstileScriptPromise = null;
        reject(new Error("Unable to load Cloudflare Turnstile script."));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export function resetTurnstileScriptLoaderForTests(): void {
  turnstileScriptPromise = null;
}

export interface TurnstileWidgetProps {
  siteKey?: string;
  enabled?: boolean;
  misconfigured?: boolean;
  misconfigurationReason?: TurnstileMisconfigurationReason;
  resetNonce?: number;
  onTokenChange: (token: string) => void;
}

export default function TurnstileWidget({
  siteKey = "",
  enabled = false,
  misconfigured = false,
  misconfigurationReason,
  resetNonce = 0,
  onTokenChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [widgetNotice, setWidgetNotice] = useState<{
    type: "error" | "expired" | "verified" | null;
    message: string;
  }>({ type: null, message: "" });

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  const effectiveSiteKey = siteKey.trim();

  useEffect(() => {
    if (!enabled || !effectiveSiteKey) {
      return;
    }

    let cancelled = false;

    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) {
          return;
        }
        if (widgetIdRef.current) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: effectiveSiteKey,
          theme: "light",
          callback: (token: string) => {
            onTokenChangeRef.current(token);
            setWidgetNotice({
              type: "verified",
              message: "Security check completed.",
            });
          },
          "expired-callback": () => {
            onTokenChangeRef.current("");
            setWidgetNotice({
              type: "expired",
              message: "Security check expired. Please verify again before submitting.",
            });
          },
          "timeout-callback": () => {
            onTokenChangeRef.current("");
            setWidgetNotice({
              type: "expired",
              message: "Security check timed out. Please try again.",
            });
          },
          "error-callback": () => {
            onTokenChangeRef.current("");
            setWidgetNotice({
              type: "error",
              message:
                "Security verification could not complete. Please refresh the widget or call/WhatsApp us.",
            });
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          onTokenChangeRef.current("");
          setWidgetNotice({
            type: "error",
            message:
              "Security widget failed to load. Please check your connection or call/WhatsApp us directly.",
          });
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore teardown errors if DOM node was already detached
        }
        widgetIdRef.current = null;
      }
    };
  }, [enabled, effectiveSiteKey]);

  useEffect(() => {
    if (resetNonce <= 0) {
      return;
    }
    onTokenChangeRef.current("");
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors if widget has not mounted yet
      }
    }
  }, [resetNonce]);

  if (misconfigured) {
    const detail =
      misconfigurationReason === "missing-both-keys"
        ? "NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are both missing in production."
        : misconfigurationReason === "missing-site-key"
          ? "NEXT_PUBLIC_TURNSTILE_SITE_KEY is missing on the client."
          : "TURNSTILE_SECRET_KEY is missing on the server.";

    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
      >
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <span>
          Bot verification is misconfigured ({detail}). Form submissions are blocked until Turnstile
          configuration is complete.
        </span>
      </div>
    );
  }

  if (!enabled || !effectiveSiteKey) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} data-testid="turnstile-container" />
      <div aria-live="polite" className="min-h-[1rem]">
        {widgetNotice.type === "error" || widgetNotice.type === "expired" ? (
          <p className="flex items-center gap-1.5 text-xs text-amber-700 font-medium">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{widgetNotice.message}</span>
          </p>
        ) : widgetNotice.type === "verified" ? (
          <p className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{widgetNotice.message}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
