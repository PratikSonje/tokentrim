import { WorkloadForm } from "@/components/WorkloadForm";
import { MODELS } from "@/data/models";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
      <header className="mb-8 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          TokenTrim by Meterline
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Audit your LLM workload across 5 deterministic savings levers.
        </h1>
        <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
          Enter one or more Workload Lines below across {MODELS.length} verified
          models from 6 providers. All calculations run deterministically in
          sequential waterfall order with zero double-counting.
        </p>
      </header>

      <WorkloadForm />
    </main>
  );
}
