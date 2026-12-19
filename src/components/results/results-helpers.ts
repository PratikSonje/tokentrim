import { getModelById } from "@/data/models";
import type {
  CtaTier,
  LineCostResult,
  WorkloadCostResult,
} from "@/lib/cost-engine";

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: safe > 0 && safe < 10 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatPer1MUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(safe);
}

export type WaterfallStepKind = "baseline" | "self-serve" | "meterline" | "final";

export interface WaterfallStep {
  id: string;
  label: string;
  kind: WaterfallStepKind;
  amount: number;
  remainingAfter: number;
  barStartPct: number;
  barWidthPct: number;
  shareOfBaselinePct: number;
  note: string;
}

export function buildWaterfallSteps(
  result: WorkloadCostResult,
): WaterfallStep[] {
  const baseline = Math.max(0, result.baselineSpend);
  const toPct = (val: number) =>
    baseline > 0 ? Math.min(100, Math.max(0, (val / baseline) * 100)) : 0;

  let running = baseline;

  const leverDefs: Array<{
    id: string;
    label: string;
    kind: "self-serve" | "meterline";
    amount: number;
    note: string;
  }> = [
    {
      id: "downgrade",
      label: "1. Model Downgrade",
      kind: "self-serve",
      amount: result.leverTotals.modelDowngrade,
      note: "Cheapest catalog model meeting your quality requirement per task",
    },
    {
      id: "routing",
      label: "2. Task Routing",
      kind: "self-serve",
      amount: result.leverTotals.routing,
      note: "Rule-based split of routine requests to smallest qualified model",
    },
    {
      id: "caching",
      label: "3. Prompt Caching",
      kind: "self-serve",
      amount: result.leverTotals.promptCaching,
      note: "Repeated prefix reads at provider cache-hit rates",
    },
    {
      id: "batch",
      label: "4. Batch Pricing",
      kind: "self-serve",
      amount: result.leverTotals.batchPricing,
      note: "24h-deferrable traffic at real provider batch discounts",
    },
    {
      id: "meterline",
      label: "5. Meterline Committed (20%)",
      kind: "meterline",
      amount: result.leverTotals.meterlineCommitted,
      note: "Flat 20% committed-capacity discount on remaining list spend",
    },
  ];

  const steps: WaterfallStep[] = [
    {
      id: "baseline",
      label: "Baseline Monthly Spend",
      kind: "baseline",
      amount: baseline,
      remainingAfter: baseline,
      barStartPct: 0,
      barWidthPct: baseline > 0 ? 100 : 0,
      shareOfBaselinePct: baseline > 0 ? 100 : 0,
      note: "Current monthly list-price spend before optimizations",
    },
  ];

  for (const lever of leverDefs) {
    const savings = Math.max(0, lever.amount);
    const nextRemaining = Math.max(0, running - savings);
    steps.push({
      id: lever.id,
      label: lever.label,
      kind: lever.kind,
      amount: savings,
      remainingAfter: nextRemaining,
      barStartPct: toPct(nextRemaining),
      barWidthPct: toPct(savings),
      shareOfBaselinePct: toPct(savings),
      note: lever.note,
    });
    running = nextRemaining;
  }

  steps.push({
    id: "optimised",
    label: "Optimised Monthly Spend",
    kind: "final",
    amount: Math.max(0, result.optimisedSpend),
    remainingAfter: Math.max(0, result.optimisedSpend),
    barStartPct: 0,
    barWidthPct: toPct(result.optimisedSpend),
    shareOfBaselinePct: toPct(result.optimisedSpend),
    note: "Projected monthly bill after all 5 sequential levers",
  });

  return steps;
}

export function hasQualifyingUpgradeAlternativesOnly(
  line: LineCostResult,
): boolean {
  return (
    line.qualityWarning !== null &&
    line.topOptions.length > 0 &&
    line.topOptions.every((opt) => !opt.isRecommended)
  );
}

export function shouldShowCachingAssumption(
  result: WorkloadCostResult,
  hasPrefixInput = false,
): boolean {
  if (hasPrefixInput || result.leverTotals.promptCaching > 0) {
    return true;
  }
  return result.lines.some((line) =>
    line.topOptions.some((opt) => {
      const model = getModelById(opt.modelId);
      return (
        Boolean(model?.supportsCaching) &&
        opt.selfServeMonthlySpend < opt.standardMonthlySpend - 1e-6
      );
    }),
  );
}

export interface CtaShellCopy {
  badge: string;
  title: string;
  description: string;
  primaryActionLabel: string;
  secondaryActionLabel: string | null;
  day4Notice: string;
}

export function getCtaShellCopy(
  ctaTier: CtaTier,
  totalSavings: number,
  selfServeSavings: number,
): CtaShellCopy {
  if (ctaTier === "meterline-call") {
    return {
      badge: "High-savings band (> $1,000/mo)",
      title: `Capture ${formatUsd(totalSavings)}/mo — book a Meterline capacity & routing review`,
      description: `Self-serve API changes save ${formatUsd(selfServeSavings)}/mo, and Meterline committed capacity plus cross-provider routing unlocks ${formatUsd(totalSavings)}/mo (${formatUsd(totalSavings * 12)}/yr).`,
      primaryActionLabel: "Book Meterline savings call & email report",
      secondaryActionLabel: "Copy shareable report link",
      day4Notice:
        "Day 4 backend preview: lead capture, Neon Postgres report snapshots, Resend email delivery, and public /r/[id] share links connect here next.",
    };
  }

  if (ctaTier === "price-drop-alert") {
    return {
      badge: "Lean stack (< $50/mo savings)",
      title:
        "Your workload is already cost-efficient — get price-drop alerts instead",
      description: `Total potential savings are ${formatUsd(totalSavings)}/mo (${formatUsd(selfServeSavings)}/mo self-serve). We will not invent fake savings; leave your email when alerts launch to get notified if your stack's token rates drop.`,
      primaryActionLabel: "Tell me when prices drop for my stack",
      secondaryActionLabel: "Copy shareable report link",
      day4Notice:
        "Day 4 backend preview: email alert signup, Neon Postgres report snapshots, and /r/[id] share links connect here next.",
    };
  }

  return {
    badge: "Standard savings band ($50–$1,000/mo)",
    title: `Save & email your ${formatUsd(totalSavings)}/mo optimization report`,
    description: `Self-serve API optimizations save ${formatUsd(selfServeSavings)}/mo, and adding Meterline's 20% committed capacity reaches ${formatUsd(totalSavings)}/mo (${formatUsd(totalSavings * 12)}/yr).`,
    primaryActionLabel: "Save & email my report",
    secondaryActionLabel: "Copy shareable report link",
    day4Notice:
      "Day 4 backend preview: Neon Postgres report snapshots, Resend report emails, and privacy-stripped /r/[id] share URLs connect here next.",
  };
}
