"use client";

import { useState, type FormEvent } from "react";
import type { WorkloadCostResult, WorkloadLineInput } from "@/lib/cost-engine";
import { getCtaShellCopy } from "./results-helpers";

interface CachedReport {
  id: string;
  shareUrl: string;
}

interface ShareFeedback {
  kind: "copied" | "ready" | "error";
  message: string;
  shareUrl?: string;
}

interface LeadSubmitFeedback {
  ok: boolean;
  message: string;
  shareUrl?: string | null;
  emailSent?: boolean;
}

function formatRateLimitMessage(
  baseMessage: string,
  retryAfterHeader: string | null,
  bodySeconds?: number,
): string {
  const headerNum = retryAfterHeader ? Number(retryAfterHeader.trim()) : NaN;
  const seconds =
    Number.isFinite(headerNum) && headerNum > 0
      ? Math.ceil(headerNum)
      : typeof bodySeconds === "number" && bodySeconds > 0
        ? Math.ceil(bodySeconds)
        : null;

  if (!seconds) return baseMessage;
  if (seconds < 60) {
    return `${baseMessage} Try again in about ${seconds} second${seconds === 1 ? "" : "s"}.`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `${baseMessage} Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ResultsCtaShell({
  result,
  workloadLines = [],
}: {
  result: WorkloadCostResult;
  workloadLines?: readonly WorkloadLineInput[];
}) {
  const copy = getCtaShellCopy(
    result.ctaTier,
    result.totalSavings,
    result.selfServeSavings,
  );

  const [cachedReport, setCachedReport] = useState<CachedReport | null>(null);
  const [isCopyingShare, setIsCopyingShare] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<ShareFeedback | null>(null);

  const [showLeadForm, setShowLeadForm] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadFeedback, setLeadFeedback] = useState<LeadSubmitFeedback | null>(
    null,
  );

  const borderClass =
    result.ctaTier === "meterline-call"
      ? "border-cyan-500/40 bg-cyan-950/25"
      : result.ctaTier === "price-drop-alert"
        ? "border-slate-700 bg-slate-900/80"
        : "border-emerald-500/40 bg-emerald-950/20";

  async function handleCopyShareLink() {
    if (isCopyingShare) return;

    if (cachedReport) {
      const copied = await copyTextToClipboard(cachedReport.shareUrl);
      setShareFeedback({
        kind: copied ? "copied" : "ready",
        message: copied
          ? "Shareable report link copied to your clipboard."
          : "Clipboard permission unavailable — copy your saved report link below:",
        shareUrl: cachedReport.shareUrl,
      });
      return;
    }

    if (workloadLines.length === 0) {
      setShareFeedback({
        kind: "error",
        message:
          "Recalculate your workload above before generating a shareable link.",
      });
      return;
    }

    setIsCopyingShare(true);
    setShareFeedback(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workload: { lines: workloadLines } }),
      });

      let body: Record<string, unknown> | null = null;
      try {
        body = (await response.json()) as Record<string, unknown>;
      } catch {
        body = null;
      }

      if (
        response.ok &&
        body?.ok === true &&
        typeof body.id === "string" &&
        typeof body.shareUrl === "string"
      ) {
        const snapshot: CachedReport = { id: body.id, shareUrl: body.shareUrl };
        setCachedReport(snapshot);
        const copied = await copyTextToClipboard(snapshot.shareUrl);
        setShareFeedback({
          kind: copied ? "copied" : "ready",
          message: copied
            ? "Snapshot saved and shareable link copied to your clipboard."
            : "Snapshot saved! Copy your shareable report link below:",
          shareUrl: snapshot.shareUrl,
        });
        return;
      }

      const rawMessage =
        typeof body?.message === "string" && body.message.trim().length > 0
          ? body.message
          : "Could not create a shareable snapshot right now. Please try again.";
      const message =
        response.status === 429
          ? formatRateLimitMessage(
              rawMessage,
              response.headers.get("retry-after"),
              typeof body?.retryAfterSeconds === "number"
                ? body.retryAfterSeconds
                : undefined,
            )
          : rawMessage;

      setShareFeedback({ kind: "error", message });
    } catch {
      setShareFeedback({
        kind: "error",
        message:
          "Network error while saving your shareable report. Please try again.",
      });
    } finally {
      setIsCopyingShare(false);
    }
  }

  async function handleLeadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingLead) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLeadFeedback({
        ok: false,
        message: "Please enter a valid work email address.",
      });
      return;
    }

    if (!cachedReport && workloadLines.length === 0) {
      setLeadFeedback({
        ok: false,
        message: "Recalculate your workload above before saving your report.",
      });
      return;
    }

    setIsSubmittingLead(true);
    setLeadFeedback(null);

    const payload: Record<string, unknown> = {
      email: trimmedEmail,
      name: name.trim(),
      company: company.trim(),
      website,
    };

    if (cachedReport) {
      payload.reportId = cachedReport.id;
    } else {
      payload.workload = { lines: workloadLines };
    }

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      let body: Record<string, unknown> | null = null;
      try {
        body = (await response.json()) as Record<string, unknown>;
      } catch {
        body = null;
      }

      if (response.ok && body?.ok === true) {
        const reportId =
          typeof body.reportId === "string" ? body.reportId : null;
        const shareUrl =
          typeof body.shareUrl === "string" ? body.shareUrl : null;
        if (reportId && shareUrl) {
          setCachedReport({ id: reportId, shareUrl });
        }

        setLeadFeedback({
          ok: true,
          message:
            typeof body.message === "string"
              ? body.message
              : "Your report has been saved.",
          shareUrl,
          emailSent: body.emailSent === true,
        });
        return;
      }

      const rawMessage =
        typeof body?.message === "string" && body.message.trim().length > 0
          ? body.message
          : "Could not save your report right now. Please try again.";
      const message =
        response.status === 429
          ? formatRateLimitMessage(
              rawMessage,
              response.headers.get("retry-after"),
              typeof body?.retryAfterSeconds === "number"
                ? body.retryAfterSeconds
                : undefined,
            )
          : rawMessage;

      setLeadFeedback({ ok: false, message });
    } catch {
      setLeadFeedback({
        ok: false,
        message: "Network error while sending your report. Please try again.",
      });
    } finally {
      setIsSubmittingLead(false);
    }
  }

  return (
    <section
      aria-label="Next steps for your optimization report"
      className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${borderClass}`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 max-w-2xl space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
            {copy.badge}
          </span>
          <h2 className="text-lg font-semibold text-white">{copy.title}</h2>
          <p className="text-xs leading-relaxed text-slate-300">
            {copy.description}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => {
              setShowLeadForm((prev) => !prev);
              setLeadFeedback(null);
            }}
            aria-expanded={showLeadForm}
            className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 sm:w-auto"
          >
            {copy.primaryActionLabel}
          </button>
          {copy.secondaryActionLabel && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              disabled={isCopyingShare}
              aria-busy={isCopyingShare}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 sm:w-auto"
            >
              {isCopyingShare
                ? "Creating link..."
                : cachedReport && shareFeedback?.kind === "copied"
                  ? "Link copied"
                  : copy.secondaryActionLabel}
            </button>
          )}
        </div>
      </div>

      {shareFeedback && (
        <div
          role={shareFeedback.kind === "error" ? "alert" : "status"}
          className={`mt-4 min-w-0 rounded-xl border px-4 py-3 text-xs ${
            shareFeedback.kind === "error"
              ? "border-rose-500/40 bg-rose-950/40 text-rose-100"
              : "border-emerald-500/35 bg-emerald-950/35 text-emerald-100"
          }`}
        >
          <p>{shareFeedback.message}</p>
          {shareFeedback.shareUrl && (
            <div className="mt-2 min-w-0">
              <a
                href={shareFeedback.shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block font-mono text-[11px] text-emerald-300 underline underline-offset-2 hover:text-emerald-200 break-all"
              >
                {shareFeedback.shareUrl}
              </a>
            </div>
          )}
        </div>
      )}

      {showLeadForm && (
        <form
          onSubmit={handleLeadSubmit}
          noValidate
          className="mt-4 space-y-4 rounded-xl border border-slate-800 bg-slate-950/75 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="lead-work-email"
                className="block text-xs font-medium text-slate-200"
              >
                Work email <span className="text-rose-400">*</span>
              </label>
              <input
                id="lead-work-email"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-name"
                className="block text-xs font-medium text-slate-200"
              >
                Name <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="lead-name"
                name="name"
                type="text"
                maxLength={100}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-medium text-slate-200"
              >
                Company <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="lead-company"
                name="company"
                type="text"
                maxLength={120}
                autoComplete="organization"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Acme AI"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Honeypot field to trap automated spam submissions */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="lead-website">Website</label>
            <input
              id="lead-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-[11px] text-slate-400">
              Used only to email your report and follow up on Meterline capacity
              — never shown on your shareable <code>/r/[id]</code> link.
            </p>
            <button
              type="submit"
              disabled={isSubmittingLead}
              aria-busy={isSubmittingLead}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 sm:w-auto"
            >
              {isSubmittingLead ? "Saving & sending..." : "Send my report"}
            </button>
          </div>

          {leadFeedback && (
            <div
              role={leadFeedback.ok ? "status" : "alert"}
              className={`min-w-0 rounded-xl border px-4 py-3 text-xs ${
                leadFeedback.ok
                  ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-100"
                  : "border-rose-500/40 bg-rose-950/40 text-rose-100"
              }`}
            >
              <p>{leadFeedback.message}</p>
              {leadFeedback.shareUrl && (
                <div className="mt-2 flex min-w-0 flex-wrap items-center gap-3">
                  <a
                    href={leadFeedback.shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 font-mono text-[11px] text-emerald-300 underline underline-offset-2 hover:text-emerald-200 break-all"
                  >
                    {leadFeedback.shareUrl}
                  </a>
                  <button
                    type="button"
                    onClick={() => copyTextToClipboard(leadFeedback.shareUrl!)}
                    className="rounded-lg border border-emerald-500/40 bg-emerald-950 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-900"
                  >
                    Copy link
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      )}

      <p className="mt-3 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
        {copy.footerNote}
      </p>
    </section>
  );
}
