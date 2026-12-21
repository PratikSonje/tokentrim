import { BENCHMARK_SOURCES } from "@/data/models";
import type { LineCostResult } from "@/lib/cost-engine";
import {
  formatUsd,
  hasQualifyingUpgradeAlternativesOnly,
} from "./results-helpers";

export function LineBreakdownSection({
  lines,
}: {
  lines: readonly LineCostResult[];
}) {
  return (
    <section
      aria-label="Per-line workload breakdown and top model comparisons"
      className="space-y-5"
    >
      <div>
        <h2 className="text-base font-semibold text-white">
          Per-Line Breakdown & Top 3 Model Options
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Each workload line shows the deterministic path, sequential lever
          totals, and the top 3 benchmark-backed catalog options.
        </p>
      </div>

      <div className="space-y-5">
        {lines.map((line, index) => {
          const showUpgradeAlternativesLabel =
            hasQualifyingUpgradeAlternativesOnly(line);

          return (
            <article
              key={line.id}
              className="min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 items-center rounded-full bg-slate-800 px-2.5 text-xs font-semibold text-slate-200">
                      Line {index + 1}
                    </span>
                    <h3 className="text-sm font-semibold text-white">
                      {line.label}
                    </h3>
                    {line.isCrossProvider && (
                      <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-inset ring-amber-400/30">
                        Cross-provider
                        {line.downgradeIsCrossProvider &&
                        !line.routingIsCrossProvider
                          ? " downgrade"
                          : !line.downgradeIsCrossProvider &&
                              line.routingIsCrossProvider
                            ? " routing"
                            : ""}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300">
                    <span className="text-slate-400">Model path:</span>{" "}
                    <span className="font-medium text-white">
                      {line.currentModel.displayName}
                    </span>{" "}
                    →{" "}
                    <span className="font-medium text-emerald-300">
                      {line.recommendedModel.displayName}
                    </span>
                    {line.routingModel && line.routingSplit > 0 ? (
                      <span className="text-slate-300">
                        {" "}
                        (+ {Math.round(line.routingSplit * 100)}% routed →{" "}
                        <span className="font-medium text-emerald-200">
                          {line.routingModel.displayName}
                        </span>
                        )
                      </span>
                    ) : null}
                  </p>
                </div>

                <div className="text-left sm:text-right tabular-nums">
                  <p className="text-xs text-slate-400">
                    {formatUsd(line.baselineSpend)}/mo →{" "}
                    <span className="font-semibold text-emerald-300">
                      {formatUsd(line.optimisedSpend)}/mo
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-emerald-400">
                    Save {formatUsd(line.totalSavings)}/mo (
                    {formatUsd(line.annualSavings)}/yr)
                  </p>
                </div>
              </div>

              {line.qualityWarning && (
                <div
                  role="status"
                  className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-100"
                >
                  <p className="font-semibold text-rose-200">
                    Quality guard triggered
                  </p>
                  <p className="mt-0.5 text-rose-100/90">
                    {line.qualityWarning}
                  </p>
                </div>
              )}

              <p className="text-sm text-slate-200">{line.reason}</p>

              <dl className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs sm:grid-cols-5">
                <div>
                  <dt className="text-slate-400">Downgrade</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-300 tabular-nums">
                    {formatUsd(line.levers.modelDowngrade)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Routing</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-300 tabular-nums">
                    {formatUsd(line.levers.routing)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Caching</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-300 tabular-nums">
                    {formatUsd(line.levers.promptCaching)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Batch</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-300 tabular-nums">
                    {formatUsd(line.levers.batchPricing)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Meterline 20%</dt>
                  <dd className="mt-0.5 font-semibold text-cyan-300 tabular-nums">
                    {formatUsd(line.levers.meterlineCommitted)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Top {line.topOptions.length} Model Options
                  </h4>
                  {showUpgradeAlternativesLabel && (
                    <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                      Qualifying upgrade alternatives (current model is outside
                      this quality tier)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  {line.topOptions.map((opt) => (
                    <div
                      key={opt.modelId}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 text-xs ${
                        opt.isRecommended
                          ? "border-emerald-500/50 bg-emerald-950/20"
                          : "border-slate-800 bg-slate-950/80"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div>
                            <p className="font-semibold text-white">
                              {opt.displayName}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {opt.providerLabel} · {opt.catalogTier}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {opt.isRecommended && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Recommended
                              </span>
                            )}
                            {opt.isCurrentModel && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                                Current
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 rounded-lg bg-slate-900/90 p-2 tabular-nums min-[420px]:grid-cols-3 min-[420px]:gap-1.5">
                          <div className="min-w-0">
                            <p className="text-[10px] text-slate-400">List</p>
                            <p className="break-words font-medium text-slate-200">
                              {formatUsd(opt.standardMonthlySpend)}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] text-slate-400">
                              Self-serve
                            </p>
                            <p className="break-words font-semibold text-emerald-300">
                              {formatUsd(opt.selfServeMonthlySpend)}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] text-slate-400">
                              + Meterline
                            </p>
                            <p className="break-words font-semibold text-cyan-300">
                              {formatUsd(opt.withMeterlineMonthlySpend)}
                            </p>
                          </div>
                        </div>

                        <p className="text-[11px] leading-relaxed text-slate-300">
                          {opt.tradeoffNote}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1 border-t border-slate-800/80 pt-2">
                        {opt.benchmarkSourceIds.map((sourceId) => {
                          const src = BENCHMARK_SOURCES[sourceId];
                          return (
                            <a
                              key={sourceId}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={src.name}
                              className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 underline-offset-2 hover:text-emerald-300 hover:underline"
                            >
                              {sourceId}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
