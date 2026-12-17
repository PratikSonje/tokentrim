# Model Quality Tiers & Per-Task Qualification Matrix

Verified **2026-12-17** against public leaderboards and official provider model documentation.  
TokenTrim tracks each model's provider lineup role (`catalogTier`: `flagship` | `mid-tier` | `smallest`) separately from its per-task eligibility (`taskTiers`: `Partial<Record<TaskType, QualityTier>>`). If a model lacks reliable capability for a task (or lacks verified benchmark evidence), that task is omitted (`unqualified`) rather than guessed.

---

## Primary Benchmark & Doc Sources

| Source ID | Benchmark / Doc | Scope & Caveats | URL |
| :--- | :--- | :--- | :--- |
| `aa-index` | Artificial Analysis Intelligence Index | Composite intelligence (reasoning, coding, math, knowledge work), speed & blended cost | https://artificialanalysis.ai/leaderboards/models |
| `lmarena` | LMArena (Chatbot Arena) | Blind crowdsourced human preference Elo for general chat & instruction following | https://arena.ai |
| `swebench` | SWE-bench Verified | Real-world GitHub Python issue resolution; static public subset carries potential pretraining contamination caveats vs. SWE-bench Pro/Live | https://www.swebench.com/ |
| `tbench` | Terminal-Bench 4.1 | Multi-step autonomous CLI, debugging, and environment-execution tasks | https://www.tbench.ai/ |
| `bfcl-v4` | Berkeley Function Calling Leaderboard (BFCL) V4 | Single-turn, multi-turn, parallel tool calling & AST adherence | https://gorilla.cs.berkeley.edu/leaderboard.html |
| `openai-docs` | OpenAI Models & Pricing Docs | Official model positioning, tool use, structured outputs & reasoning specs | https://developers.openai.com/api/docs/pricing |
| `claude-docs` | Anthropic Claude Models Overview | Official capability & latency positioning across Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 | https://platform.claude.com/docs/en/models/overview |
| `gemini-docs` | Google Gemini Models & Pricing Docs | Official model positioning across Gemini 4 Carbon/Neon, 3.8 Flash, 3.5 Flash-Lite | https://aistudio.google.com/docs/models |
| `mistral-docs` | Mistral Models Catalog | Official architecture, tool-use, structured output & parameter specs | https://docs.mistral.ai/models |
| `deepseek-docs` | DeepSeek API Models & Pricing | Official specs for `deepseek-v4-pro` and `deepseek-flash` (`DeepSeek-V4.1-Flash-1214`) | https://api-docs.deepseek.com/quick_start/pricing/ |
| `together-docs` | Together AI Serverless Catalog | Verified function calling, structured output & context specs for hosted open-weight models | https://docs.together.ai/docs/serverless/models |

---

## Qualification Bar by Task Type (All 6 Task Types)

1. **`chat`**: Conversational coherence, instruction following, low hallucination. Anchored to **LMArena**, **Artificial Analysis**, and provider docs. All 23 models qualify in their respective tier (`flagship` / `mid-tier` / `smallest`).
2. **`classification/extraction`**: Structured JSON adherence, schema reliability, deterministic labeling. Anchored to provider structured-output support and **BFCL V4** AST/schema checks. All 23 models qualify.
3. **`summarisation`**: Long-context comprehension and faithful compression. Anchored to **Artificial Analysis** and provider context/summarisation positioning. All 23 models qualify, though tiny edge models (`ministral-3-3b-25-12`, `Qwen/Qwen3.5-9B`) are marked as judgment calls for dense multi-document synthesis.
4. **`RAG/Q&A`**: Grounded retrieval synthesis and instruction adherence over retrieved chunks. Anchored to **Artificial Analysis** and provider RAG/document-QnA specs. All 23 models qualify; ultra-small edge models (`ministral-3-3b-25-12`) are marked as judgment calls for low-complexity Q&A only.
5. **`code generation`**: Syntactic accuracy, multi-file reasoning, and repository edits. Anchored to **SWE-bench Verified** and **Artificial Analysis** coding index. Smallest edge/budget models without strong published coding benchmarks (`ministral-3-3b-25-12`, `Qwen/Qwen3.5-9B`) are **disqualified** here so `cheapest that works` does not recommend them for production code generation; `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, and `zai-org/GLM-5.3-Flash` carry `smallest` qualification for lightweight code tasks with explicit benchmark/judgment notes.
6. **`agentic/multi-step`**: Multi-turn tool orchestration, error recovery, shell/environment execution. Anchored to **Terminal-Bench 4.1**, **BFCL V4**, and **SWE-bench**. All `smallest` models except none? Wait—**no `smallest`-tier model** is qualified for `agentic/multi-step` because multi-turn tool-loop error compounding degrades sharply below mid-tier (`Terminal-Bench 4.1` and `BFCL V4` multi-turn are dominated by `flagship` and top `mid-tier` models). Under `cheapest that works` on `agentic/multi-step`, TokenTrim deterministically escalates `smallest → mid-tier` (ADR-0005).

---

## Per-Model Tier & Task Placement Table (23 Active Models)

| Provider | Model ID | `catalogTier` | Qualified Tasks (`taskTiers`) | Disqualified Tasks | Placement Basis & Judgment Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenAI** | `gpt-6.3-astra` | `flagship` | All 6 (`must stay frontier`) | — | Top-tier on `aa-index` (~64) & `tbench` 4.1 (~68.2% max); `swebench` & `bfcl-v4` leader |
| **OpenAI** | `gpt-6.2-sol` | `mid-tier` | All 6 (`good enough is fine`) | — | Balanced workhorse on `openai-docs` & `aa-index`; strong `swebench` & `bfcl-v4` coverage |
| **OpenAI** | `gpt-6.1-terra` | `mid-tier` | All 6 (`good enough is fine`) | — | Fast mid-tier on `openai-docs`; `agentic/multi-step` placement is a **judgment call** for bounded tool loops |
| **OpenAI** | `gpt-6-luna` | `smallest` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation` (`cheapest that works`) | `agentic/multi-step` | High-volume budget tier per `openai-docs`; disqualified for `agentic/multi-step` (no `tbench` 4.1 frontier agentic parity; **judgment call** for lightweight `code generation`) |
| **Anthropic** | `claude-fable-5-2` | `flagship` | All 6 (`must stay frontier`) | — | `aa-index` (~65), `lmarena` (~1500+), `tbench` 4.1 (~65.8%), `swebench` top tier per `claude-docs` |
| **Anthropic** | `claude-opus-5-5` | `flagship` | All 6 (`must stay frontier`) | — | Primary agentic coding & knowledge-work flagship (`claude-docs`, `tbench` 4.1 ~65.8%, `bfcl-v4`) |
| **Anthropic** | `claude-sonnet-5-5` | `mid-tier` | All 6 (`good enough is fine`) | — | Speed/intelligence balance (`claude-docs`); strong coding & tool calling (`swebench`, `bfcl-v4`) |
| **Anthropic** | `claude-haiku-5-5` | `smallest` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation` (`cheapest that works`) | `agentic/multi-step` | Positioned by `claude-docs` for classification, extraction & routing; **judgment call** allowing simple `code generation` and excluding `agentic/multi-step` |
| **Google** | `gemini-4-carbon` | `flagship` | All 6 (`must stay frontier`) | — | Strongest Gemini reasoning/agentic coding model (`gemini-docs`, `aa-index`, `tbench` 4.1 ~61–64%) |
| **Google** | `gemini-4-neon` | `flagship` | All 6 (`must stay frontier`) | — | Fast frontier model (`gemini-docs`, `aa-index` low-to-mid 60s, `swebench`) |
| **Google** | `gemini-3.8-flash` | `mid-tier` | All 6 (`good enough is fine`) | — | Positioned by `gemini-docs` for software engineering & autonomous agents at Flash pricing |
| **Google** | `gemini-3.5-flash-lite` | `smallest` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation` (`cheapest that works`) | `agentic/multi-step` | Positioned by `gemini-docs` for high-volume data processing & translation; **judgment call** excluding open-ended `agentic/multi-step` |
| **Mistral** | `mistral-large-4-0` | `flagship` | All 6 (`must stay frontier`) | — | Open-weight 1050B/52B MoE flagship (`mistral-docs`, `lmarena` ~1414); trails closed flagships on `tbench` (~24.75% base harness) but qualifies for Mistral flagship workflows |
| **Mistral** | `mistral-small-4-0-26-03` | `mid-tier` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation`, `agentic/multi-step` (`good enough is fine`) | — | 119B/6.5B MoE unifying Instruct, Magistral & Devstral (`mistral-docs`); `agentic/multi-step` is a **judgment call** based on Devstral/Magistral unification |
| **Mistral** | `ministral-3-14b-25-12` | `mid-tier` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation` (`good enough is fine`) | `agentic/multi-step` | Edge 14B model (`mistral-docs`) with structured outputs & function calling; **judgment call** excluding `agentic/multi-step` |
| **Mistral** | `ministral-3-3b-25-12` | `smallest` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A` (`cheapest that works`) | `code generation`, `agentic/multi-step` | Edge 3B model (`mistral-docs`); **judgment call** limiting to simple chat/extraction/short summarisation/RAG |
| **DeepSeek** | `deepseek-v4-pro` | `flagship` | All 6 (`must stay frontier`) | — | `swebench` top tier (~96%+ Verified with contamination caveat), `deepseek-docs` reasoning & coding flagship |
| **DeepSeek** | `deepseek-flash` | `mid-tier` | All 6 (`good enough is fine`) | — | `DeepSeek-V4.1-Flash-1214`: enhanced agentic capability (`tbench` 4.1 ~57.0% with agent harnesses, `deepseek-docs`) |
| **Together AI** | `moonshotai/Kimi-K3.1-Pro` | `flagship` | All 6 (`must stay frontier`) | — | `tbench` 4.1 ~59.7%, `aa-index` ~59.7, function calling & structured outputs (`together-docs`) |
| **Together AI** | `meta-models/Muse-Spark-Open-816B-A42B` | `flagship` | All 6 (`must stay frontier`) | — | 816B/42B open MoE (`together-docs`); **judgment call** on `flagship` equivalence pending broader public leaderboard coverage |
| **Together AI** | `meta-models/Muse-Glimmer-30B` | `mid-tier` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation` (`good enough is fine`) | `agentic/multi-step` | 30B open model with function calling (`together-docs`); **judgment call** placing at `mid-tier` and excluding complex `agentic/multi-step` |
| **Together AI** | `zai-org/GLM-5.3-Flash` | `smallest` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A`, `code generation` (`cheapest that works`) | `agentic/multi-step` | Small/fast GLM-5.3 variant with function calling & structured outputs (`together-docs`); **judgment call** excluding `agentic/multi-step` |
| **Together AI** | `Qwen/Qwen3.5-9B` | `smallest` | `chat`, `classification/extraction`, `summarisation`, `RAG/Q&A` (`cheapest that works`) | `code generation`, `agentic/multi-step` | Compact 9B open model (`together-docs`); **judgment call** excluding `code generation` and `agentic/multi-step` |
