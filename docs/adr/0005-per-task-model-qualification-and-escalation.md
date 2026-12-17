# Per-Task Model Qualification and Deterministic Escalation

Each catalog entry tracks its provider lineup tier via `catalogTier` (`flagship | mid-tier | smallest`) and its per-task eligibility via `taskTiers: Partial<Record<TaskType, QualityTier>>` (omitting a task marks the model unqualified for it), alongside `benchmarkSourceIds`, `tradeoffNote`, and optional `disqualificationNotes` so UI reasons stay synced with `MODEL_TIERS.md`.

## Considered Options

- **Assume every `smallest` or `mid-tier` model qualifies for every task**: Risks recommending weak small models for `code generation` or `agentic/multi-step` workflows under `cheapest that works`.
- **Maintain separate qualification prose in UI components and `MODEL_TIERS.md`**: Causes drift between displayed model comparisons and documented benchmark citations.

## Consequences

- When zero models in the requested tier qualify for a task, the engine escalates deterministically (`smallest → mid-tier → flagship`) and picks the cheapest qualifying model; if the user's current model already costs less, it is kept.
- If the user's current model is unqualified for the selected task, the engine surfaces a quality warning rather than inventing downgrade savings.
- Any unmeasured model/task placement is explicitly flagged as a judgment call in `MODEL_TIERS.md`, anchored to public leaderboards (Artificial Analysis, LMArena, SWE-bench Pro/Live/Verified, BFCL V4, Terminal-Bench, tau-bench, BenchLM) and official provider docs.
