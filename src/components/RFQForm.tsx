"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, CheckCircle2, Loader2, Send, FileText } from "lucide-react";
import TurnstileWidget from "@/components/TurnstileWidget";
import { getTelLink, siteConfig } from "@/lib/site-config";
import type { TurnstileClientConfig } from "@/lib/turnstile";

interface RFQFormInputs {
  name: string;
  company: string;
  email: string;
  phone: string;
  productInterest: string;
  quantity: number;
  message: string;
  website?: string;
}

const DEFAULT_GREENSTAR_RFQ_CATEGORIES = [
  "Automatic Sliding Gate",
  "Automatic Swing Gate",
  "Automatic Rolling Shutters",
  "Automatic Boom Barriers",
  "Automatic Garage Door",
  "Automatic Glass Door",
  "Motorized Curtains",
  "Home Automation",
  "Home Theater Automation",
  "Security Systems (CCTV / Alarm)",
  "Access Control System",
  "Centralized Vacuum Cleaner",
  "Fire Balls",
  "Gate Fabrication & Installation",
  "Other / Not Listed",
];

export interface RFQFormProps {
  categoryOptions?: string[];
  turnstileConfig?: TurnstileClientConfig;
  defaultProductInterest?: string;
}

export default function RFQForm({
  categoryOptions = DEFAULT_GREENSTAR_RFQ_CATEGORIES,
  turnstileConfig,
  defaultProductInterest = "",
}: RFQFormProps = {}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [deliverySummary, setDeliverySummary] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetNonce, setTurnstileResetNonce] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<RFQFormInputs>({
    defaultValues: {
      productInterest: defaultProductInterest,
    },
  });

  const turnstileMisconfigured = Boolean(turnstileConfig?.misconfigured);
  const turnstileEnabled = Boolean(
    !turnstileMisconfigured && turnstileConfig?.enabled && turnstileConfig.siteKey
  );

  const onSubmit = async (data: RFQFormInputs) => {
    if (turnstileMisconfigured) {
      setSubmitError(
        "Bot verification is misconfigured on this site. Please call or WhatsApp us directly."
      );
      return;
    }
    if (turnstileEnabled && !turnstileToken.trim()) {
      setSubmitError("Please complete the security check before submitting.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setDeliverySummary(null);
    setDbStatus(null);
    setEmailStatus(null);
    try {
      const res = await fetch("/api/rfq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          quantity: Number(data.quantity),
          source: "rfq_form",
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      const result = (await res.json()) as {
        message?: string;
        databaseStatus?: string;
        emailStatus?: string;
      };
      if (!res.ok) {
        if (turnstileEnabled) {
          setTurnstileResetNonce((prev) => prev + 1);
          setTurnstileToken("");
        }
        throw new Error(result.message || "Submission failed.");
      }
      setDeliverySummary(result.message || null);
      setSubmitSuccess(true);
      setDbStatus(result.databaseStatus ?? null);
      setEmailStatus(result.emailStatus ?? null);
      setTurnstileResetNonce((prev) => prev + 1);
      setTurnstileToken("");
      reset();
    } catch (err: unknown) {
      if (turnstileEnabled) {
        setTurnstileResetNonce((prev) => prev + 1);
        setTurnstileToken("");
      }
      setSubmitError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="rfq" className="py-20 bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-12">
          {/* Left info panel */}
          <div className="lg:col-span-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-50 border border-green-100 text-xs font-bold text-green-700 uppercase tracking-widest mb-4">
              <FileText className="h-3.5 w-3.5" />
              Request for Quotation
            </div>
            <h2 className="text-3xl font-bold text-slate-900 mb-4">
              Request a Formal Project Quote
            </h2>
            <p className="text-slate-600 text-sm leading-relaxed mb-8">
              Need multi-unit pricing, site hardware BOQs, or installation scheduling across Nepal?
              Share your quantity and automation category below for a formal quotation.
            </p>

            <div className="space-y-4">
              {[
                {
                  title: "Site & Load Sizing",
                  desc: "We match gate motors, barriers, and controllers to actual gate weight, span, and duty cycle.",
                },
                {
                  title: "Nationwide Project Supply",
                  desc: "Commercial complexes, apartments, factories, and residences supplied from our Butwal base.",
                },
                {
                  title: "Direct Engineering Support",
                  desc: `Call or WhatsApp ${siteConfig.phoneDisplay} for urgent project timelines.`,
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <h3 className="text-sm font-bold text-slate-900 mb-1">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
              <a
                href={getTelLink()}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-green-600 hover:text-green-700 transition-colors"
              >
                Call {siteConfig.phoneDisplay} Directly
              </a>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
              {submitSuccess ? (
                <div className="text-center py-8 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-green-50 border border-green-200 flex items-center justify-center mx-auto text-green-600">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900">
                    Quotation Request Received
                  </h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                    {deliverySummary ||
                      "Thank you. Our technical sales team will review your requirements and get back to you."}
                  </p>
                  <div className="inline-flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 pt-2">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      Database:{" "}
                      <span className="font-mono text-slate-700">
                        {dbStatus || "unavailable"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      Email:{" "}
                      <span className="font-mono text-slate-700">
                        {emailStatus || "unavailable"}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitSuccess(false);
                        setDeliverySummary(null);
                      }}
                      className="text-sm text-green-700 hover:underline font-medium"
                    >
                      Submit another quotation request
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm"
                    >
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="rfq-name"
                        className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                      >
                        Contact Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rfq-name"
                        type="text"
                        placeholder="Ram Bahadur Thapa"
                        {...register("name", {
                          required: "Name is required",
                          minLength: { value: 2, message: "Min 2 characters" },
                        })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors"
                      />
                      {errors.name && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {errors.name.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="rfq-company"
                        className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                      >
                        Company / Organization <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rfq-company"
                        type="text"
                        placeholder="Lumbini Builders Pvt. Ltd."
                        {...register("company", {
                          required: "Company is required",
                          minLength: { value: 2, message: "Min 2 characters" },
                        })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors"
                      />
                      {errors.company && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {errors.company.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="rfq-email"
                        className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                      >
                        Work Email <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rfq-email"
                        type="email"
                        placeholder="procurement@company.com"
                        {...register("email", {
                          required: "Email is required",
                          pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Invalid email" },
                        })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors"
                      />
                      {errors.email && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {errors.email.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="rfq-phone"
                        className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                      >
                        Phone Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rfq-phone"
                        type="tel"
                        placeholder="+977 98XXXXXXXX"
                        {...register("phone", {
                          required: "Phone is required",
                          minLength: { value: 7, message: "Min 7 digits" },
                        })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors"
                      />
                      {errors.phone && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {errors.phone.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="rfq-product"
                        className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                      >
                        Product / Service Category <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="rfq-product"
                        {...register("productInterest", { required: "Please select a product" })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors bg-white"
                      >
                        <option value="">Select Greenstar product or service...</option>
                        {categoryOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {errors.productInterest && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {errors.productInterest.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="rfq-quantity"
                        className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                      >
                        Quantity (Units) <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rfq-quantity"
                        type="number"
                        min={1}
                        step={1}
                        placeholder="e.g. 4"
                        {...register("quantity", {
                          required: "Quantity is required",
                          valueAsNumber: true,
                          min: { value: 1, message: "Must be at least 1" },
                        })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors"
                      />
                      {errors.quantity && (
                        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {errors.quantity.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="rfq-message"
                      className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5"
                    >
                      Project Specifications / Site Details{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      id="rfq-message"
                      rows={4}
                      placeholder="Include gate weight/width, boom length, preferred brand (e.g. DEA / Ditec), site city, or installation timeline..."
                      {...register("message", {
                        required: "Please describe your requirements",
                        minLength: { value: 5, message: "Min 5 characters" },
                      })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600 transition-colors resize-y min-h-[100px]"
                    />
                    {errors.message && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        {errors.message.message}
                      </p>
                    )}
                  </div>

                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="rfq-website">Leave this field empty</label>
                    <input
                      id="rfq-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      {...register("website")}
                    />
                  </div>

                  <TurnstileWidget
                    enabled={turnstileEnabled}
                    siteKey={turnstileConfig?.siteKey}
                    misconfigured={turnstileConfig?.misconfigured}
                    misconfigurationReason={turnstileConfig?.misconfigurationReason}
                    resetNonce={turnstileResetNonce}
                    onTokenChange={(token) => {
                      setTurnstileToken(token);
                      if (token) setSubmitError(null);
                    }}
                  />

                  <button
                    type="submit"
                    disabled={isSubmitting || turnstileMisconfigured}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 bg-slate-900 hover:bg-green-700 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-xl transition-colors shadow-sm"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Submitting RFQ...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" /> Submit Request for Quotation
                      </>
                    )}
                  </button>

                  <p className="text-center text-xs text-slate-400">
                    Your information is used solely to process your quotation request and is never
                    shared with third parties.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
