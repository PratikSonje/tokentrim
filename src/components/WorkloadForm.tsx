"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  MODELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/data/models";
import {
  calculateWorkloadCost,
  type WorkloadCostResult,
} from "@/lib/cost-engine";
import {
  SAMPLE_INTAKE_DESCRIPTION,
  submitPlainEnglishIntake,
} from "@/lib/intake/client";
import {
  INTAKE_MAX_INPUT_CHARS,
  type InferableWorkloadField,
} from "@/lib/intake/types";
import {
  getWorkloadDraftServerSnapshot,
  getWorkloadDraftSnapshot,
  resetWorkloadDraft,
  saveWorkloadDraft,
  subscribeWorkloadDraft,
} from "@/lib/workload-draft-store";
import {
  EXAMPLE_WORKLOAD_DRAFT,
  MAX_WORKLOAD_LINES,
  WORKLOAD_DRAFT_SCHEMA_VERSION,
  createBlankDraftLine,
  validateDraftWorkload,
  type DraftWorkloadLine,
  type LineFieldErrors,
} from "@/lib/workload-schema";

const PROVIDER_OPTIONS: ReadonlyArray<{ id: ProviderId; label: string }> =
  Array.from(
    new Map(MODELS.map((model) => [model.provider, model.providerLabel])).entries(),
  ).map(([id, label]) => ({ id, label }));

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount > 0 && amount < 10 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatPer1MUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
}

function hasAnyLineErrors(errors: Record<string, LineFieldErrors>): boolean {
  return Object.values(errors).some(
    (fieldErrors) => Object.keys(fieldErrors).length > 0,
  );
}

const QUALITY_DESCRIPTIONS: Record<QualityRequirement, string> = {
  "must stay frontier": "Must stay frontier (flagship only, 0% routing)",
  "good enough is fine": "Good enough is fine (mid-tier + task routing)",
  "cheapest that works": "Cheapest that works (smallest qualified tier)",
};

function InferredBadge({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300 ring-1 ring-inset ring-amber-400/30">
      Inferred
    </span>
  );
}

export function WorkloadForm() {
  const draft = useSyncExternalStore(
    subscribeWorkloadDraft,
    getWorkloadDraftSnapshot,
    getWorkloadDraftServerSnapshot,
  );

  const [intakeText, setIntakeText] = useState("");
  const [isParsingIntake, setIsParsingIntake] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeNotice, setIntakeNotice] = useState<{
    lineCount: number;
    model: string;
    inferredCount: number;
  } | null>(null);
  const [inferredByLineId, setInferredByLineId] = useState<
    Record<string, InferableWorkloadField[]>
  >({});

  const [lineErrors, setLineErrors] = useState<Record<string, LineFieldErrors>>(
    {},
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<WorkloadCostResult | null>(
    null,
  );

  const lines = draft.lines;

  function updateLines(nextLines: DraftWorkloadLine[]): void {
    saveWorkloadDraft({
      schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
      lines: nextLines,
    });
  }

  function clearFieldError(
    lineId: string,
    field: keyof LineFieldErrors,
  ): void {
    if (!lineErrors[lineId]?.[field]) return;
    const nextLineErrs = { ...lineErrors[lineId] };
    delete nextLineErrs[field];
    const nextErrors = { ...lineErrors };
    if (Object.keys(nextLineErrs).length === 0) {
      delete nextErrors[lineId];
    } else {
      nextErrors[lineId] = nextLineErrs;
    }
    setLineErrors(nextErrors);
    if (!hasAnyLineErrors(nextErrors)) {
      setFormError(null);
    }
  }

  function clearInferredField(
    lineId: string,
    field: InferableWorkloadField,
  ): void {
    const existing = inferredByLineId[lineId];
    if (!existing || !existing.includes(field)) return;
    const filtered = existing.filter((item) => item !== field);
    setInferredByLineId((prev) => {
      const next = { ...prev };
      if (filtered.length === 0) {
        delete next[lineId];
      } else {
        next[lineId] = filtered;
      }
      return next;
    });
  }

  function handleLineChange<K extends keyof DraftWorkloadLine>(
    lineId: string,
    field: K,
    value: DraftWorkloadLine[K],
  ): void {
    const nextLines = lines.map((line) =>
      line.id === lineId ? { ...line, [field]: value } : line,
    );
    updateLines(nextLines);
    setPreviewResult(null);
    if (field !== "id") {
      clearInferredField(lineId, field as InferableWorkloadField);
    }
    if (field !== "id" && field !== "label") {
      clearFieldError(lineId, field as keyof LineFieldErrors);
    }
  }

  function handleProviderChange(lineId: string, providerId: ProviderId): void {
    const firstModel = MODELS.find((model) => model.provider === providerId);
    if (!firstModel) return;
    handleLineChange(lineId, "modelId", firstModel.id);
  }

  function handleAddLine(): void {
    if (lines.length >= MAX_WORKLOAD_LINES) return;
    updateLines([...lines, createBlankDraftLine()]);
    setPreviewResult(null);
    if (!hasAnyLineErrors(lineErrors)) {
      setFormError(null);
    }
  }

  function handleRemoveLine(lineId: string): void {
    if (lines.length <= 1) return;
    updateLines(lines.filter((line) => line.id !== lineId));
    const nextErrors = { ...lineErrors };
    delete nextErrors[lineId];
    setLineErrors(nextErrors);
    setInferredByLineId((prev) => {
      if (!(lineId in prev)) return prev;
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
    if (!hasAnyLineErrors(nextErrors)) {
      setFormError(null);
    }
    setPreviewResult(null);
  }

  function handleLoadExample(): void {
    saveWorkloadDraft(EXAMPLE_WORKLOAD_DRAFT);
    setInferredByLineId({});
    setIntakeNotice(null);
    setIntakeError(null);
    setLineErrors({});
    setFormError(null);
    setPreviewResult(null);
  }

  function handleClear(): void {
    resetWorkloadDraft();
    setInferredByLineId({});
    setIntakeNotice(null);
    setIntakeError(null);
    setLineErrors({});
    setFormError(null);
    setPreviewResult(null);
  }

  async function handleIntakeSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    const trimmed = intakeText.trim();
    if (trimmed.length === 0 || intakeText.length > INTAKE_MAX_INPUT_CHARS) {
      return;
    }

    setIsParsingIntake(true);
    setIntakeError(null);

    const result = await submitPlainEnglishIntake(intakeText);
    setIsParsingIntake(false);

    if (!result.ok) {
      setIntakeNotice(null);
      setIntakeError(result.message);
      return;
    }

    saveWorkloadDraft({
      schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
      lines: result.draftLines,
    });
    setInferredByLineId(result.inferredByLineId);
    setIntakeError(null);
    setIntakeNotice({
      lineCount: result.draftLines.length,
      model: result.model,
      inferredCount: result.inferredCount,
    });
    setLineErrors({});
    setFormError(null);
    setPreviewResult(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const validation = validateDraftWorkload(lines);
    if (!validation.valid) {
      setLineErrors(validation.lineErrors);
      setFormError(validation.formError);
      setPreviewResult(null);
      return;
    }

    setLineErrors({});
    setFormError(null);
    const result = calculateWorkloadCost(validation.lines);
    setPreviewResult(result);
  }

  const intakeCharCount = intakeText.length;
  const isIntakeOverLimit = intakeCharCount > INTAKE_MAX_INPUT_CHARS;
  const isParseDisabled =
    isParsingIntake || intakeText.trim().length === 0 || isIntakeOverLimit;

  return (
    <div className="space-y-8">
      <section
        aria-label="Plain-English AI workload intake"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm"
      >
        <form onSubmit={handleIntakeSubmit} noValidate className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor="plain-english-intake"
                className="block text-sm font-semibold text-white"
              >
                Describe your LLM workload in plain English (optional)
              </label>
              <p className="mt-0.5 text-xs text-slate-400">
                Paste a quick summary of your models, monthly volume, and
                latency needs to pre-fill the structured form below.
              </p>
            </div>

            <button
              type="button"
              disabled={isParsingIntake}
              onClick={() => {
                setIntakeText(SAMPLE_INTAKE_DESCRIPTION);
                setIntakeError(null);
              }}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
            >
              Try sample description
            </button>
          </div>

          <textarea
            id="plain-english-intake"
            rows={3}
            maxLength={INTAKE_MAX_INPUT_CHARS}
            value={intakeText}
            disabled={isParsingIntake}
            aria-describedby="plain-english-intake-counter plain-english-intake-privacy"
            onChange={(e) => {
              setIntakeText(e.target.value);
              if (intakeError) setIntakeError(null);
            }}
            placeholder="e.g. We run a support bot on GPT-6.3 Astra handling 40k chats/month with a long system prompt, plus a nightly batch job tagging 200k tickets on Claude Opus 5.5."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none disabled:opacity-60"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              id="plain-english-intake-counter"
              className={`text-xs tabular-nums ${
                isIntakeOverLimit ? "text-rose-300" : "text-slate-400"
              }`}
            >
              {intakeCharCount.toLocaleString("en-US")} /{" "}
              {INTAKE_MAX_INPUT_CHARS.toLocaleString("en-US")} characters
            </p>

            <button
              type="submit"
              disabled={isParseDisabled}
              aria-busy={isParsingIntake}
              className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              {isParsingIntake ? "Parsing workload..." : "Parse workload"}
            </button>
          </div>

          <p
            id="plain-english-intake-privacy"
            className="text-xs text-slate-400"
          >
            Uses Google Gemini Free Tier (<code>gemini-3.5-flash-lite</code>) —
            prompts may be used to improve Google products. Do not paste
            confidential info, API keys, or PII. Raw descriptions are never saved
            to browser storage.
          </p>
        </form>

        {intakeError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-100"
          >
            <p className="font-medium text-amber-200">
              Using manual structured form
            </p>
            <p className="mt-0.5 text-xs text-amber-100/90">{intakeError}</p>
          </div>
        )}

        {intakeNotice && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100"
          >
            <p className="font-semibold text-emerald-200">
              Review and edit the extracted numbers before clicking Calculate
              deterministic savings.
            </p>
            <p className="mt-1 text-xs text-emerald-100/90">
              Pre-filled {intakeNotice.lineCount} workload line
              {intakeNotice.lineCount === 1 ? "" : "s"} using{" "}
              <code>{intakeNotice.model}</code>.{" "}
              {intakeNotice.inferredCount > 0
                ? `${intakeNotice.inferredCount} field${intakeNotice.inferredCount === 1 ? " was" : "s were"} estimated and marked with an Inferred badge.`
                : "All extracted fields matched your description directly."}{" "}
              Cost math runs 100% deterministically only after you submit below.
            </p>
          </div>
        )}
      </section>

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label="Multi-line LLM workload form"
        className="space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <span className="font-medium text-white">
              {lines.length} / {MAX_WORKLOAD_LINES} workload lines
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-xs text-slate-400">
              Draft auto-saved locally (schema v{WORKLOAD_DRAFT_SCHEMA_VERSION},
              no PII)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadExample}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              Load example workload
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
            >
              Clear
            </button>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
          >
            {formError}
          </div>
        )}

        <div className="space-y-5">
          {lines.map((line, index) => {
            const selectedModel = getModelById(line.modelId) ?? MODELS[0]!;
            const selectedProvider = selectedModel.provider;
            const providerModels = MODELS.filter(
              (model) => model.provider === selectedProvider,
            );
            const errs = lineErrors[line.id] ?? {};
            const inferredSet = new Set(inferredByLineId[line.id] ?? []);

            return (
              <fieldset
                key={line.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm"
              >
                <legend className="sr-only">
                  Workload Line {index + 1}
                </legend>

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div className="flex flex-1 flex-wrap items-center gap-3">
                    <span className="inline-flex h-7 items-center rounded-full bg-slate-800 px-2.5 text-xs font-semibold text-slate-200">
                      Line {index + 1}
                    </span>
                    <div className="min-w-[200px] flex-1">
                      <label
                        htmlFor={`${line.id}-label`}
                        className="sr-only"
                      >
                        Workload line {index + 1} name (optional)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`${line.id}-label`}
                          type="text"
                          maxLength={80}
                          value={line.label}
                          onChange={(e) =>
                            handleLineChange(line.id, "label", e.target.value)
                          }
                          placeholder="Optional label (e.g. Support chat, Nightly tagger)"
                          className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                        />
                        <InferredBadge active={inferredSet.has("label")} />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveLine(line.id)}
                    disabled={lines.length <= 1}
                    aria-label={`Remove workload line ${index + 1}`}
                    className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {/* Field 1a: Current Provider */}
                  <div>
                    <label
                      htmlFor={`${line.id}-provider`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      1. Current provider
                    </label>
                    <select
                      id={`${line.id}-provider`}
                      value={selectedProvider}
                      onChange={(e) =>
                        handleProviderChange(
                          line.id,
                          e.target.value as ProviderId,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                    >
                      {PROVIDER_OPTIONS.map((provider) => (
                        <option key={provider.id} value={provider.id}>
                          {provider.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Field 1b: Current Model */}
                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`${line.id}-model`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      Current model ({MODELS.length} verified models)
                      <InferredBadge active={inferredSet.has("modelId")} />
                    </label>
                    <select
                      id={`${line.id}-model`}
                      value={selectedModel.id}
                      aria-invalid={Boolean(errs.modelId)}
                      aria-describedby={
                        errs.modelId ? `${line.id}-model-error` : `${line.id}-model-meta`
                      }
                      onChange={(e) =>
                        handleLineChange(line.id, "modelId", e.target.value)
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    >
                      {providerModels.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.displayName} ({model.catalogTier}) — $
                          {model.inputPricePer1M.toFixed(2)} in / $
                          {model.outputPricePer1M.toFixed(2)} out per 1M
                        </option>
                      ))}
                    </select>
                    <p
                      id={`${line.id}-model-meta`}
                      className="mt-1 text-xs text-slate-400"
                    >
                      {selectedModel.supportsCaching &&
                      selectedModel.cacheReadPricePer1M !== null
                        ? `Prompt caching: ${formatPer1MUsd(selectedModel.cacheReadPricePer1M)}/1M read`
                        : "Prompt caching: unsupported"}
                      {" · "}
                      {selectedModel.supportsBatch
                        ? `Batch API: ${Math.round(selectedModel.batchDiscount * 100)}% off${selectedModel.batchStacksWithCache ? " (stacks with cache)" : " (does not stack with cache)"}`
                        : "Batch API: unsupported (0%)"}
                    </p>
                    {errs.modelId && (
                      <p
                        id={`${line.id}-model-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.modelId}
                      </p>
                    )}
                  </div>

                  {/* Field 2: Requests per month */}
                  <div>
                    <label
                      htmlFor={`${line.id}-requests`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      2. Requests per month
                      <InferredBadge
                        active={inferredSet.has("requestsPerMonth")}
                      />
                    </label>
                    <input
                      id={`${line.id}-requests`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={1_000_000_000}
                      maxLength={20}
                      step={1}
                      value={line.requestsPerMonth}
                      aria-invalid={Boolean(errs.requestsPerMonth)}
                      aria-describedby={
                        errs.requestsPerMonth
                          ? `${line.id}-requests-error`
                          : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "requestsPerMonth",
                          e.target.value,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    />
                    {errs.requestsPerMonth && (
                      <p
                        id={`${line.id}-requests-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.requestsPerMonth}
                      </p>
                    )}
                  </div>

                  {/* Field 3a: Avg input tokens */}
                  <div>
                    <label
                      htmlFor={`${line.id}-input-tokens`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      3a. Avg input tokens / request
                      <InferredBadge
                        active={inferredSet.has("avgInputTokens")}
                      />
                    </label>
                    <input
                      id={`${line.id}-input-tokens`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={2_000_000}
                      maxLength={20}
                      step={1}
                      value={line.avgInputTokens}
                      aria-invalid={Boolean(errs.avgInputTokens)}
                      aria-describedby={
                        errs.avgInputTokens
                          ? `${line.id}-input-tokens-error`
                          : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "avgInputTokens",
                          e.target.value,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    />
                    {errs.avgInputTokens && (
                      <p
                        id={`${line.id}-input-tokens-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.avgInputTokens}
                      </p>
                    )}
                  </div>

                  {/* Field 3b: Avg output tokens */}
                  <div>
                    <label
                      htmlFor={`${line.id}-output-tokens`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      3b. Avg output tokens / request
                      <InferredBadge
                        active={inferredSet.has("avgOutputTokens")}
                      />
                    </label>
                    <input
                      id={`${line.id}-output-tokens`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={1_000_000}
                      maxLength={20}
                      step={1}
                      value={line.avgOutputTokens}
                      aria-invalid={Boolean(errs.avgOutputTokens)}
                      aria-describedby={
                        errs.avgOutputTokens
                          ? `${line.id}-output-tokens-error`
                          : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "avgOutputTokens",
                          e.target.value,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    />
                    {errs.avgOutputTokens && (
                      <p
                        id={`${line.id}-output-tokens-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.avgOutputTokens}
                      </p>
                    )}
                  </div>

                  {/* Field 4: Task type */}
                  <div>
                    <label
                      htmlFor={`${line.id}-task`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      4. Task type
                      <InferredBadge active={inferredSet.has("taskType")} />
                    </label>
                    <select
                      id={`${line.id}-task`}
                      value={line.taskType}
                      aria-invalid={Boolean(errs.taskType)}
                      aria-describedby={
                        errs.taskType ? `${line.id}-task-error` : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "taskType",
                          e.target.value as TaskType,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    >
                      {TASK_TYPES.map((task) => (
                        <option key={task} value={task}>
                          {task}
                        </option>
                      ))}
                    </select>
                    {errs.taskType && (
                      <p
                        id={`${line.id}-task-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.taskType}
                      </p>
                    )}
                  </div>

                  {/* Field 5: Quality requirement */}
                  <div>
                    <label
                      htmlFor={`${line.id}-quality`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      5. Quality requirement
                      <InferredBadge
                        active={inferredSet.has("qualityRequirement")}
                      />
                    </label>
                    <select
                      id={`${line.id}-quality`}
                      value={line.qualityRequirement}
                      aria-invalid={Boolean(errs.qualityRequirement)}
                      aria-describedby={
                        errs.qualityRequirement
                          ? `${line.id}-quality-error`
                          : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "qualityRequirement",
                          e.target.value as QualityRequirement,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    >
                      {QUALITY_REQUIREMENTS.map((quality) => (
                        <option key={quality} value={quality}>
                          {QUALITY_DESCRIPTIONS[quality]}
                        </option>
                      ))}
                    </select>
                    {errs.qualityRequirement && (
                      <p
                        id={`${line.id}-quality-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.qualityRequirement}
                      </p>
                    )}
                  </div>

                  {/* Field 6: Repeated prefix share (%) */}
                  <div>
                    <label
                      htmlFor={`${line.id}-prefix-share`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      6. Repeated input prefix share (0–100%)
                      <InferredBadge
                        active={inferredSet.has("repeatedPrefixShare")}
                      />
                    </label>
                    <input
                      id={`${line.id}-prefix-share`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      maxLength={12}
                      step={1}
                      value={line.repeatedPrefixShare}
                      aria-invalid={Boolean(errs.repeatedPrefixShare)}
                      aria-describedby={
                        errs.repeatedPrefixShare
                          ? `${line.id}-prefix-error`
                          : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "repeatedPrefixShare",
                          e.target.value,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    />
                    {errs.repeatedPrefixShare && (
                      <p
                        id={`${line.id}-prefix-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.repeatedPrefixShare}
                      </p>
                    )}
                  </div>

                  {/* Field 7: 24h-deferrable share (%) */}
                  <div>
                    <label
                      htmlFor={`${line.id}-deferrable-share`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      7. 24h-deferrable traffic share (0–100%)
                      <InferredBadge
                        active={inferredSet.has("deferrableShare")}
                      />
                    </label>
                    <input
                      id={`${line.id}-deferrable-share`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      maxLength={12}
                      step={1}
                      value={line.deferrableShare}
                      aria-invalid={Boolean(errs.deferrableShare)}
                      aria-describedby={
                        errs.deferrableShare
                          ? `${line.id}-deferrable-error`
                          : undefined
                      }
                      onChange={(e) =>
                        handleLineChange(
                          line.id,
                          "deferrableShare",
                          e.target.value,
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none aria-[invalid=true]:border-rose-500"
                    />
                    {errs.deferrableShare && (
                      <p
                        id={`${line.id}-deferrable-error`}
                        role="alert"
                        className="mt-1 text-xs text-rose-300"
                      >
                        {errs.deferrableShare}
                      </p>
                    )}
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleAddLine}
            disabled={lines.length >= MAX_WORKLOAD_LINES}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            + Add workload line
          </button>

          <button
            type="submit"
            className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            Calculate deterministic savings
          </button>
        </div>
      </form>

      {previewResult && (
        <section
          aria-label="Temporary Day 2 calculation preview"
          className="space-y-4 rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Day 2 Calculation Preview
              </p>
              <p className="text-xs text-slate-400">
                Temporary verification table — full Results dashboard, lever
                chart, and lead/share flows arrive in Days 3–4.
              </p>
            </div>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300">
              CTA band: {previewResult.ctaTier}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-xs text-slate-400">Baseline Spend</p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {formatUsd(previewResult.baselineSpend)}/mo
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-xs text-slate-400">Self-serve API Savings</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-300">
                {formatUsd(previewResult.selfServeSavings)}/mo
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Remaining: {formatUsd(previewResult.selfServeOptimisedSpend)}/mo
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-slate-950 p-4">
              <p className="text-xs text-slate-400">
                + Meterline 20% Optimised
              </p>
              <p className="mt-1 text-2xl font-semibold text-emerald-400">
                {formatUsd(previewResult.optimisedSpend)}/mo
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Total saved: {formatUsd(previewResult.totalSavings)}/mo (
                {formatUsd(previewResult.annualSavings)}/yr)
              </p>
            </div>
          </div>

          {previewResult.routerOverheadDisclosure && (
            <p className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
              {previewResult.routerOverheadDisclosure}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Line</th>
                  <th className="py-2 pr-3 font-medium">Model Path</th>
                  <th className="py-2 pr-3 font-medium">Baseline</th>
                  <th className="py-2 pr-3 font-medium">Self-serve</th>
                  <th className="py-2 pr-3 font-medium">Optimised</th>
                  <th className="py-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {previewResult.lines.map((line) => (
                  <tr key={line.id}>
                    <td className="py-2.5 pr-3 font-medium text-white">
                      {line.label}
                    </td>
                    <td className="py-2.5 pr-3">
                      {line.currentModel.displayName} →{" "}
                      {line.recommendedModel.displayName}
                      {line.routingModel
                        ? ` (+ ${Math.round(line.routingSplit * 100)}% → ${line.routingModel.displayName})`
                        : ""}
                    </td>
                    <td className="py-2.5 pr-3">
                      {formatUsd(line.baselineSpend)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {formatUsd(line.selfServeOptimisedSpend)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-emerald-400">
                      {formatUsd(line.optimisedSpend)}
                    </td>
                    <td className="py-2.5">
                      <span>{line.reason}</span>
                      {line.isCrossProvider && (
                        <span className="ml-2 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] text-amber-300">
                          Cross-provider
                        </span>
                      )}
                      {line.qualityWarning && (
                        <span className="ml-2 inline-block rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] text-rose-300">
                          {line.qualityWarning}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <details className="rounded-xl border border-slate-800 bg-slate-950 p-3">
            <summary className="cursor-pointer text-xs font-medium text-slate-300">
              Inspect raw deterministic engine JSON
            </summary>
            <pre className="mt-3 max-h-80 overflow-auto text-[11px] text-slate-300">
              {JSON.stringify(previewResult, null, 2)}
            </pre>
          </details>
        </section>
      )}
    </div>
  );
}
