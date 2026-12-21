import type { WorkloadCostResult } from "@/lib/cost-engine";
import { buildWaterfallSteps, formatUsd } from "./results-helpers";

export function LeverWaterfall({ result }: { result: WorkloadCostResult }) {
  const steps = buildWaterfallSteps(result);

  return (
    <section
      aria-label="5-lever sequential waterfall breakdown"
      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">
            Sequential 5-Lever Waterfall (Zero Double-Counting)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Order: Model Downgrade → Task Routing → Prompt Caching → Batch
            Pricing → Meterline 20%. Each lever acts only on remaining spend.
          </p>
        </div>
        <p className="max-w-full break-words rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-300">
          {formatUsd(result.baselineSpend)} − {formatUsd(result.totalSavings)} ={" "}
          <span className="font-semibold text-emerald-300">
            {formatUsd(result.optimisedSpend)}
          </span>
        </p>
      </div>

      <div className="mt-4 space-y-3.5">
        {steps.map((step) => {
          const isLever = step.kind === "self-serve" || step.kind === "meterline";
          const barColor =
            step.kind === "baseline"
              ? "bg-slate-500"
              : step.kind === "self-serve"
                ? "bg-emerald-400"
                : step.kind === "meterline"
                  ? "bg-cyan-400"
                  : "bg-emerald-600";

          const amountColor =
            step.kind === "self-serve"
              ? "text-emerald-300"
              : step.kind === "meterline"
                ? "text-cyan-300"
                : step.kind === "final"
                  ? "text-emerald-400"
                  : "text-white";

          const visualWidth =
            step.barWidthPct > 0 ? Math.max(step.barWidthPct, 1.5) : 0;

          return (
            <div key={step.id} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-slate-100">
                    {step.label}
                  </span>
                  <span className="ml-2 hidden text-slate-400 sm:inline">
                    {step.note}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 tabular-nums">
                  <span className={`font-semibold ${amountColor}`}>
                    {isLever ? `-${formatUsd(step.amount)}` : formatUsd(step.amount)}
                    /mo
                  </span>
                  <span className="text-slate-400">
                    {isLever
                      ? `${Math.round(step.shareOfBaselinePct)}% · left ${formatUsd(step.remainingAfter)}`
                      : `${Math.round(step.shareOfBaselinePct)}% of baseline`}
                  </span>
                </div>
              </div>

              <div
                className="h-3 w-full overflow-hidden rounded-full bg-slate-950 ring-1 ring-inset ring-slate-800"
                role="img"
                aria-label={`${step.label}: ${formatUsd(step.amount)} per month`}
              >
                {visualWidth > 0 && (
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{
                      marginLeft: `${step.barStartPct}%`,
                      width: `${Math.min(visualWidth, 100 - step.barStartPct)}%`,
                    }}
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-400 sm:hidden">
                {step.note}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
