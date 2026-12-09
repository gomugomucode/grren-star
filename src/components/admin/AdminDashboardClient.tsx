"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  LogOut,
  Mail,
  RefreshCw,
  Search,
} from "lucide-react";
import type { PaginatedResult, SerializedLead, SerializedRfq } from "@/lib/admin-records";
import {
  EMAIL_STATUS_FILTERS,
  LEAD_STATUSES,
  RFQ_STATUSES,
} from "@/lib/admin-validation";

type TabType = "leads" | "rfq";

type Props = {
  dbConfigured: boolean;
  initialLeads: PaginatedResult<SerializedLead> | null;
  initialRfqs: PaginatedResult<SerializedRfq> | null;
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "NEW":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "CONTACTED":
    case "REVIEWING":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "QUALIFIED":
    case "QUOTED":
      return "bg-purple-50 text-purple-800 border-purple-200";
    case "CONVERTED":
    case "APPROVED":
    case "COMPLETED":
      return "bg-green-50 text-green-800 border-green-200";
    case "LOST":
    case "REJECTED":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function emailBadgeClass(emailStatus: string): string {
  if (emailStatus === "sent") return "bg-green-50 text-green-800 border-green-200";
  if (emailStatus === "failed") return "bg-red-50 text-red-700 border-red-200";
  return "bg-amber-50 text-amber-800 border-amber-200";
}

function formatActivityLabel(type: string): string {
  switch (type) {
    case "CREATED":
      return "Enquiry Created";
    case "STATUS_CHANGED":
      return "Status Changed";
    case "FOLLOW_UP_CHANGED":
      return "Follow-up Updated";
    case "NOTE_ADDED":
      return "Note Updated";
    case "ASSIGNMENT_CHANGED":
      return "Assignment Changed";
    default:
      return type;
  }
}

function formatActivityDetails(
  type: string,
  details: Record<string, unknown> | null
): string | null {
  if (!details) return null;
  if (type === "CREATED" && typeof details.source === "string") {
    return `Source: ${details.source}`;
  }
  if (type === "STATUS_CHANGED") {
    return `${String(details.previousStatus ?? "—")} → ${String(details.newStatus ?? "—")}`;
  }
  if (type === "ASSIGNMENT_CHANGED") {
    return `${String(details.previousAssignedTo ?? "Unassigned")} → ${String(details.newAssignedTo ?? "Unassigned")}`;
  }
  if (type === "FOLLOW_UP_CHANGED") {
    const prev =
      typeof details.previousFollowUpAt === "string"
        ? details.previousFollowUpAt.slice(0, 10)
        : "None";
    const next =
      typeof details.newFollowUpAt === "string"
        ? details.newFollowUpAt.slice(0, 10)
        : "Cleared";
    return `${prev} → ${next}`;
  }
  if (type === "NOTE_ADDED") {
    if (details.action === "cleared") return "Note cleared";
    return typeof details.note === "string" ? details.note : "Internal note saved";
  }
  return null;
}

function RecordEditorPanel({
  item,
  tab,
  availableStatuses,
  onSaved,
  onUnauthorized,
}: {
  item: SerializedLead | SerializedRfq;
  tab: TabType;
  availableStatuses: readonly string[];
  onSaved: (updated: SerializedLead | SerializedRfq) => void;
  onUnauthorized: () => void;
}) {
  const [status, setStatus] = useState<string>(item.status);
  const [assignedTo, setAssignedTo] = useState(item.assignedTo ?? "");
  const [followUpAt, setFollowUpAt] = useState(toDateInputValue(item.followUpAt));
  const [internalNotes, setInternalNotes] = useState(item.internalNotes ?? "");
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleSaveUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setSaveFeedback(null);
    try {
      const endpoint =
        tab === "leads" ? `/api/admin/leads/${item.id}` : `/api/admin/rfq/${item.id}`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          assignedTo: assignedTo.trim() || null,
          followUpAt: followUpAt || null,
          internalNotes: internalNotes.trim() || null,
        }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload = (await response.json()) as {
        message?: string;
        item?: SerializedLead | SerializedRfq;
      };

      if (!response.ok || !payload.item) {
        setSaveFeedback({
          kind: "err",
          text: payload.message || "Failed to save changes.",
        });
        return;
      }

      onSaved(payload.item);
      setSaveFeedback({ kind: "ok", text: "Record updated." });
    } catch {
      setSaveFeedback({ kind: "err", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">{item.name}</h2>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
              item.status
            )}`}
          >
            {item.status}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {item.email} · {item.phone}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Created: {formatDateTime(item.createdAt)} · Updated:{" "}
          {formatDateTime(item.updatedAt)}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 space-y-2">
        {tab === "rfq" ? (
          <p className="text-xs font-semibold text-slate-800">
            {(item as SerializedRfq).company} —{" "}
            {(item as SerializedRfq).productInterest} (Qty:{" "}
            {(item as SerializedRfq).quantity})
          </p>
        ) : (
          <p className="text-xs font-semibold text-slate-800">
            Interest: {(item as SerializedLead).businessType}
          </p>
        )}
        <p className="whitespace-pre-wrap leading-relaxed">{item.message}</p>
        <div className="pt-2 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap gap-3">
          <span>Source: {item.source}</span>
          <span>
            Email: {item.emailStatus}
            {item.emailDelivered ? " (delivered)" : ""}
          </span>
        </div>
        {item.emailError ? (
          <p className="text-xs text-red-700">Email error: {item.emailError}</p>
        ) : null}
      </div>

      <form onSubmit={handleSaveUpdate} className="space-y-4">
        <div>
          <label
            htmlFor="admin-edit-status"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1"
          >
            Status
          </label>
          <select
            id="admin-edit-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {availableStatuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="admin-edit-assigned"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1"
            >
              Assigned To
            </label>
            <input
              id="admin-edit-assigned"
              type="text"
              maxLength={100}
              placeholder="Staff name"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="admin-edit-followup"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1"
            >
              Follow-up Date
            </label>
            <input
              id="admin-edit-followup"
              type="date"
              value={followUpAt}
              onChange={(e) => setFollowUpAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-edit-notes"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1"
          >
            Internal Notes
          </label>
          <textarea
            id="admin-edit-notes"
            rows={4}
            maxLength={4000}
            placeholder="Call outcome, quotation details, site notes..."
            value={internalNotes}
            onChange={(e) => setInternalNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {saveFeedback ? (
          <div
            className={`flex items-center gap-2 rounded-lg border p-2.5 text-xs font-medium ${
              saveFeedback.kind === "ok"
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {saveFeedback.kind === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{saveFeedback.text}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-slate-900 hover:bg-green-700 disabled:bg-slate-400 px-4 py-2.5 text-sm font-bold text-white transition-colors"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>

      <div className="pt-4 border-t border-slate-200">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
          Activity History
        </h3>
        {item.activities && item.activities.length > 0 ? (
          <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {item.activities.map((activity) => {
              const summary = formatActivityDetails(activity.type, activity.details);
              return (
                <li
                  key={activity.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {formatActivityLabel(activity.type)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(activity.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Actor: {activity.actor}
                  </p>
                  {summary ? (
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{summary}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">No recorded activity yet.</p>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboardClient({
  dbConfigured,
  initialLeads,
  initialRfqs,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<TabType>("leads");

  const [leadsData, setLeadsData] = useState<PaginatedResult<SerializedLead> | null>(
    initialLeads
  );
  const [rfqData, setRfqData] = useState<PaginatedResult<SerializedRfq> | null>(
    initialRfqs
  );

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [emailFilter, setEmailFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialLeads?.items[0]?.id ?? null
  );

  const activeData = tab === "leads" ? leadsData : rfqData;
  const activeItems: Array<SerializedLead | SerializedRfq> = activeData?.items ?? [];
  const selectedItem =
    activeItems.find((item) => item.id === selectedId) ?? activeItems[0] ?? null;

  async function fetchRecords({
    nextTab = tab,
    nextQuery = searchQuery,
    nextStatus = statusFilter,
    nextEmail = emailFilter,
    nextPage = page,
  }: {
    nextTab?: TabType;
    nextQuery?: string;
    nextStatus?: string;
    nextEmail?: string;
    nextPage?: number;
  } = {}) {
    if (!dbConfigured) return;
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      if (nextQuery) params.set("q", nextQuery);
      if (nextStatus !== "ALL") params.set("status", nextStatus);
      if (nextEmail !== "all") params.set("emailStatus", nextEmail);
      params.set("page", String(nextPage));
      params.set("pageSize", "15");

      const endpoint = nextTab === "leads" ? "/api/admin/leads" : "/api/admin/rfq";
      const response = await fetch(`${endpoint}?${params.toString()}`, {
        cache: "no-store",
      });

      if (response.status === 401) {
        router.replace("/admin/login");
        return;
      }

      const payload = (await response.json()) as {
        message?: string;
        items?: SerializedLead[] | SerializedRfq[];
        total?: number;
        page?: number;
        pageSize?: number;
        totalPages?: number;
      };

      if (!response.ok || !payload.items) {
        setFetchError(payload.message || "Unable to load records.");
        return;
      }

      const nextResult = {
        items: payload.items,
        total: payload.total ?? 0,
        page: payload.page ?? 1,
        pageSize: payload.pageSize ?? 15,
        totalPages: payload.totalPages ?? 1,
      };

      if (nextTab === "leads") {
        setLeadsData(nextResult as PaginatedResult<SerializedLead>);
      } else {
        setRfqData(nextResult as PaginatedResult<SerializedRfq>);
      }

      setSelectedId((prev) =>
        nextResult.items.some((item) => item.id === prev)
          ? prev
          : nextResult.items[0]?.id ?? null
      );
    } catch {
      setFetchError("Network error while loading records.");
    } finally {
      setLoading(false);
    }
  }

  function handleTabSwitch(nextTab: TabType) {
    setTab(nextTab);
    setStatusFilter("ALL");
    setPage(1);
    setSelectedId(null);
    void fetchRecords({ nextTab, nextStatus: "ALL", nextPage: 1 });
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setPage(1);
    setSearchQuery(trimmed);
    void fetchRecords({ nextQuery: trimmed, nextPage: 1 });
  }

  function handleSavedRecord(updated: SerializedLead | SerializedRfq) {
    if (tab === "leads") {
      const updatedLead = updated as SerializedLead;
      setLeadsData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) =>
                item.id === updatedLead.id ? updatedLead : item
              ),
            }
          : prev
      );
    } else {
      const updatedRfq = updated as SerializedRfq;
      setRfqData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) =>
                item.id === updatedRfq.id ? updatedRfq : item
              ),
            }
          : prev
      );
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const availableStatuses = tab === "leads" ? LEAD_STATUSES : RFQ_STATUSES;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              Greenstar Admin Portal
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                dbConfigured
                  ? "bg-green-50 border-green-200 text-green-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              <Database className="h-3 w-3" />
              {dbConfigured ? "PostgreSQL Connected" : "Database Unconfigured"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-green-700"
            >
              View Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {!dbConfigured ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Configure <code className="font-mono text-xs">DATABASE_URL</code> and run
            migrations to manage leads and RFQ submissions.
          </div>
        ) : null}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 w-fit">
            <button
              type="button"
              onClick={() => handleTabSwitch("leads")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                tab === "leads"
                  ? "bg-green-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Leads ({leadsData?.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch("rfq")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                tab === "rfq"
                  ? "bg-green-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              RFQs ({rfqData?.total ?? 0})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search name, email, phone..."
                  aria-label="Search records"
                  className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 hover:bg-green-700 px-3.5 py-2 text-sm font-semibold text-white"
              >
                Search
              </button>
            </form>

            <select
              aria-label="Filter by lifecycle status"
              value={statusFilter}
              onChange={(e) => {
                const nextStatus = e.target.value;
                setPage(1);
                setStatusFilter(nextStatus);
                void fetchRecords({ nextStatus, nextPage: 1 });
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All Statuses</option>
              {availableStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by email delivery status"
              value={emailFilter}
              onChange={(e) => {
                const nextEmail = e.target.value;
                setPage(1);
                setEmailFilter(nextEmail);
                void fetchRecords({ nextEmail, nextPage: 1 });
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {EMAIL_STATUS_FILTERS.map((f) => (
                <option key={f} value={f}>
                  {f === "all" ? "All Email States" : `Email: ${f}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void fetchRecords()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {fetchError ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr] gap-6 items-start">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Customer
                    </th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      {tab === "leads" ? "Product / Service" : "Company & Product"}
                    </th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Status
                    </th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Delivery
                    </th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Submitted
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        {loading ? "Loading records..." : "No matching submissions found."}
                      </td>
                    </tr>
                  ) : (
                    activeItems.map((item) => {
                      const isSelected = selectedItem?.id === item.id;
                      const isLead = tab === "leads";
                      const lead = item as SerializedLead;
                      const rfq = item as SerializedRfq;

                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedId(item.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? "bg-green-50/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-4 py-3.5 align-top">
                            <p className="text-sm font-bold text-slate-900">{item.name}</p>
                            <p className="text-xs text-slate-500">{item.email}</p>
                            <p className="text-xs text-slate-500">{item.phone}</p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            {isLead ? (
                              <p className="text-sm font-medium text-slate-800">
                                {lead.businessType}
                              </p>
                            ) : (
                              <>
                                <p className="text-sm font-medium text-slate-800">
                                  {rfq.company}
                                </p>
                                <p className="text-xs text-slate-600">
                                  {rfq.productInterest} (Qty: {rfq.quantity})
                                </p>
                              </>
                            )}
                            <p className="mt-1 text-[11px] text-slate-400">
                              Source: {item.source}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>
                            {item.followUpAt ? (
                              <p className="mt-1 text-[11px] text-slate-500">
                                Follow-up: {toDateInputValue(item.followUpAt)}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 align-top space-y-1">
                            <span className="inline-flex items-center gap-1 rounded border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-800">
                              <Database className="h-3 w-3" />
                              DB Saved
                            </span>
                            <div>
                              <span
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${emailBadgeClass(
                                  item.emailStatus
                                )}`}
                              >
                                <Mail className="h-3 w-3" />
                                {item.emailStatus}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top text-xs text-slate-600 whitespace-nowrap">
                            {formatDateTime(item.createdAt)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {activeData && activeData.totalPages > 1 ? (
              <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {activeData.page} of {activeData.totalPages} ({activeData.total}{" "}
                  total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => {
                      const nextPage = Math.max(1, page - 1);
                      setPage(nextPage);
                      void fetchRecords({ nextPage });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= activeData.totalPages}
                    onClick={() => {
                      const nextPage = page + 1;
                      setPage(nextPage);
                      void fetchRecords({ nextPage });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            {selectedItem ? (
              <RecordEditorPanel
                key={selectedItem.id}
                item={selectedItem}
                tab={tab}
                availableStatuses={availableStatuses}
                onSaved={handleSavedRecord}
                onUnauthorized={() => router.replace("/admin/login")}
              />
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">
                Select a submission from the list to inspect and update it.
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
