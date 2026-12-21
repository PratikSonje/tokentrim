import Link from "next/link";
import { PRICING_CHECKED_DATE } from "@/data/models";
import {
  CACHE_PREFIX_HIT_RATE,
  METERLINE_COMMITTED_DISCOUNT,
  type WorkloadCostResult,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import { CopyReportLinkButton } from "./CopyReportLinkButton";
import { LeverWaterfall } from "./LeverWaterfall";
import { LineBreakdownSection } from "./LineBreakdownSection";
import { ResultsCtaShell } from "./ResultsCtaShell";
import { formatUsd, shouldShowCachingAssumption } from "./results-helpers";

export function ResultsDashboard({
  result,
  hasPrefixInput,
  mode = "interactive",
  pricingCheckedAt = PRICING_CHECKED_DATE,
  workloadLines,
  calculationId,
}: {
  result: WorkloadCostResult;
  hasPrefixInput: boolean;
  mode?: "interactive" | "shared";
  pricingCheckedAt?: string;
  workloadLines?: readonly WorkloadLineInput[];
  calculationId?: number;
}) {
  const showCachingDisclosure = shouldShowCachingAssumption(
    result,
    hasPrefixInput,
  );
  const cacheHitPct = Math.round(CACHE_PREFIX_HIT_RATE * 100);
  const cacheWritePct = 100 - cacheHitPct;
  const meterlineDiscountPct = Math.round(METERLINE_COMMITTED_DISCOUNT * 100);

  return (
    <section
      aria-label="Deterministic cost optimization results"
      className="space-y-6"
    >
      {/* Headline KPIs: Baseline, Self-serve API Savings, and + Meterline 20% clearly separated */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 shadow-sm sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Baseline Monthly Spend
          </p>
          <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-white tabular-nums sm:text-3xl">
            {formatUsd(result.baselineSpend)}
            <span className="text-base font-normal text-slate-400">/mo</span>
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {formatUsd(result.baselineSpend * 12)}/yr at current published list
            rates
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-4 shadow-sm sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
            Self-Serve API Savings (Levers 1–4)
          </p>
          <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-emerald-300 tabular-nums sm:text-3xl">
            {formatUsd(result.selfServeSavings)}
            <span className="text-base font-normal text-emerald-200/80">
              /mo
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-300 tabular-nums">
            Optimised self-serve spend:{" "}
            <span className="font-semibold text-white">
              {formatUsd(result.selfServeOptimisedSpend)}/mo
            </span>{" "}
            · {formatUsd(result.selfServeAnnualSavings)}/yr saved
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-cyan-500/40 bg-cyan-950/25 p-4 shadow-sm sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-cyan-300">
            + Meterline {meterlineDiscountPct}% Committed Capacity
          </p>
          <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-cyan-300 tabular-nums sm:text-3xl">
            {formatUsd(result.optimisedSpend)}
            <span className="text-base font-normal text-cyan-200/80">/mo</span>
          </p>
          <p className="mt-1 text-xs text-slate-200 tabular-nums">
            Total savings:{" "}
            <span className="font-semibold text-white">
              {formatUsd(result.totalSavings)}/mo
            </span>{" "}
            ({formatUsd(result.annualSavings)}/yr) · +
            {formatUsd(result.meterlineSavings)}/mo Meterline
          </p>
        </div>
      </div>

      <LeverWaterfall result={result} />

      <LineBreakdownSection lines={result.lines} />

      {/* Honest Disclosures & Audit Assumptions */}
      <section
        aria-label="Methodology and pricing disclosures"
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-300 sm:p-5"
      >
        <h2 className="text-sm font-semibold text-white">
          Audit Assumptions & Honest Disclosures
        </h2>
        <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-slate-300">
          <li>
            All token prices and cache/batch rules are 100% deterministic from
            verified provider docs checked on{" "}
            <span className="font-medium text-white">{pricingCheckedAt}</span>.
          </li>
          {showCachingDisclosure && (
            <li>
              Prompt caching assumes a steady-state{" "}
              <span className="font-medium text-white">
                {cacheHitPct}% cache-hit / {cacheWritePct}% cache-write
              </span>{" "}
              ratio on repeated prefix tokens when monthly requests ≥ 2, using
              each provider&apos;s published write multiplier and read rate (0%
              where caching is unsupported).
            </li>
          )}
          {result.routerOverheadDisclosure && (
            <li>{result.routerOverheadDisclosure}</li>
          )}
          {result.hasCrossProviderRecommendations && (
            <li>
              Cross-provider recommendations are flagged above so you can weigh
              SDK/contract switching costs against token savings.
            </li>
          )}
          <li>
            Meterline Committed Capacity models a flat{" "}
            <span className="font-medium text-white">
              {meterlineDiscountPct}% off list price
            </span>{" "}
            applied after self-serve optimizations and is displayed separately
            from self-serve API savings.
          </li>
        </ul>
      </section>

      {mode === "shared" ? (
        <section
          aria-label="Run your own audit"
          className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl space-y-1">
              <h2 className="text-base font-semibold text-white">
                Want to benchmark your own LLM stack?
              </h2>
              <p className="text-xs leading-relaxed text-slate-300">
                Model your own workloads across 23 verified models and 5
                deterministic optimization levers with zero login required.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/"
                className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-300 sm:w-auto"
              >
                Run your own LLM cost audit →
              </Link>
              <CopyReportLinkButton />
            </div>
          </div>
        </section>
      ) : (
        <ResultsCtaShell
          key={calculationId ?? 0}
          result={result}
          workloadLines={workloadLines}
        />
      )}
    </section>
  );
}
