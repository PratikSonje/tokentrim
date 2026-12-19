import type { WorkloadCostResult } from "@/lib/cost-engine";
import { getCtaShellCopy } from "./results-helpers";

export function ResultsCtaShell({ result }: { result: WorkloadCostResult }) {
  const copy = getCtaShellCopy(
    result.ctaTier,
    result.totalSavings,
    result.selfServeSavings,
  );

  const borderClass =
    result.ctaTier === "meterline-call"
      ? "border-cyan-500/40 bg-cyan-950/25"
      : result.ctaTier === "price-drop-alert"
        ? "border-slate-700 bg-slate-900/80"
        : "border-emerald-500/40 bg-emerald-950/20";

  return (
    <section
      aria-label="Next steps for your optimization report"
      className={`rounded-2xl border p-5 shadow-sm ${borderClass}`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
            {copy.badge}
          </span>
          <h2 className="text-lg font-semibold text-white">{copy.title}</h2>
          <p className="text-xs leading-relaxed text-slate-300">
            {copy.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled
            title="Connects in Day 4"
            className="cursor-not-allowed rounded-xl bg-emerald-500/30 px-4 py-2.5 text-xs font-semibold text-emerald-100 ring-1 ring-inset ring-emerald-400/30"
          >
            {copy.primaryActionLabel} (Day 4)
          </button>
          {copy.secondaryActionLabel && (
            <button
              type="button"
              disabled
              title="Connects in Day 4"
              className="cursor-not-allowed rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs font-medium text-slate-300"
            >
              {copy.secondaryActionLabel} (Day 4)
            </button>
          )}
        </div>
      </div>

      <p className="mt-3 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
        {copy.day4Notice}
      </p>
    </section>
  );
}
