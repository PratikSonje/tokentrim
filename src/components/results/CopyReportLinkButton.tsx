"use client";

import { useState } from "react";

export function CopyReportLinkButton({ url }: { url?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const targetUrl =
      url ?? (typeof window !== "undefined" ? window.location.href : "");
    if (!targetUrl) return;

    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
