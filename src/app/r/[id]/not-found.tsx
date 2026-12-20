import Link from "next/link";

export default function SharedReportNotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl items-center px-4 py-16 sm:px-6">
      <div className="w-full space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          TokenTrim by Meterline
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Audit snapshot not found
        </h1>
        <p className="text-sm text-slate-300">
          This shared report link is invalid or does not match a saved
          TokenTrim audit snapshot.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Run your own LLM cost audit →
          </Link>
        </div>
      </div>
    </main>
  );
}
