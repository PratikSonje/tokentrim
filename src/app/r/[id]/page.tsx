import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ResultsDashboard } from "@/components/results/ResultsDashboard";
import { formatUsd } from "@/components/results/results-helpers";
import { getReportSnapshot } from "@/lib/reports";

export const dynamic = "force-dynamic";

const getCachedReportSnapshot = cache((id: string) => getReportSnapshot(id));

function formatUtcDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const snapshot = await getCachedReportSnapshot(id);

  if (!snapshot) {
    return {
      title: "Report Not Found — TokenTrim",
      description: "This TokenTrim audit snapshot could not be found.",
      alternates: {},
      robots: { index: false, follow: false },
    };
  }

  const { result } = snapshot;
  const lineCount = result.lines.length;
  const lineLabel = lineCount === 1 ? "1 workload line" : `${lineCount} workload lines`;

  return {
    title: `Save ${formatUsd(result.totalSavings)}/mo (${formatUsd(result.annualSavings)}/yr) — TokenTrim Audit`,
    description: `Shared TokenTrim cost audit across ${lineLabel}: ${formatUsd(result.baselineSpend)}/mo baseline to ${formatUsd(result.optimisedSpend)}/mo optimised.`,
    alternates: {},
    robots: { index: false, follow: false },
  };
}

export default async function SharedReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const snapshot = await getCachedReportSnapshot(id);

  if (!snapshot) {
    notFound();
  }

  const hasPrefixInput = snapshot.workload.lines.some(
    (line) => line.repeatedPrefixShare > 0 && line.requestsPerMonth >= 2,
  );
  const createdDate = formatUtcDate(snapshot.createdAt);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <header className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Shared TokenTrim Audit Snapshot
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Deterministic LLM Cost Breakdown
            </h1>
            <p className="text-xs text-slate-300">
              Created on{" "}
              <span className="font-medium text-white">{createdDate}</span> ·
              Pricing verified{" "}
              <span className="font-medium text-white">
                {snapshot.pricingCheckedAt}
              </span>{" "}
              · Read-only snapshot (no personal data stored or exposed)
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex w-full shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-400/60 hover:text-white sm:w-auto"
          >
            Run your own LLM cost audit →
          </Link>
        </div>
      </header>

      <ResultsDashboard
        result={snapshot.result}
        hasPrefixInput={hasPrefixInput}
        mode="shared"
        pricingCheckedAt={snapshot.pricingCheckedAt}
      />
    </main>
  );
}
