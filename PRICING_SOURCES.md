# Verified LLM Pricing Sources

All prices below are in USD per 1,000,000 (1M) tokens and were verified directly from official provider pricing and documentation pages on **2026-12-17**.

---

## OpenAI

checked 2026-12-17

- `gpt-6.3-astra`: input $8.00 / output $40.00 per 1M tokens https://developers.openai.com/api/docs/pricing
- `gpt-6.2-sol`: input $2.00 / output $10.00 per 1M tokens https://developers.openai.com/api/docs/pricing
- `gpt-6.1-terra`: input $1.00 / output $5.00 per 1M tokens https://developers.openai.com/api/docs/pricing
- `gpt-6-luna`: input $0.10 / output $0.50 per 1M tokens https://developers.openai.com/api/docs/pricing

- Prompt caching (short context ≤272k input tokens):
  - `gpt-6.3-astra`: write (30m) $10.00 (`1.25x`) / write (12h) $20.00 (`2.5x`) / read $0.40 (`0.05x`) per 1M tokens https://developers.openai.com/api/docs/pricing checked 2026-12-17
  - `gpt-6.2-sol`: write (30m) $2.50 (`1.25x`) / write (12h) $5.00 (`2.5x`) / read $0.10 (`0.05x`) per 1M tokens https://developers.openai.com/api/docs/pricing checked 2026-12-17
  - `gpt-6.1-terra`: write (30m) $1.25 (`1.25x`) / write (12h) $2.50 (`2.5x`) / read $0.05 (`0.05x`) per 1M tokens https://developers.openai.com/api/docs/pricing checked 2026-12-17
  - `gpt-6-luna`: write (30m) $0.125 (`1.25x`) / write (12h) $0.25 (`2.5x`) / read $0.01 (`0.10x`) per 1M tokens https://developers.openai.com/api/docs/pricing checked 2026-12-17
- Batch API (`supportsBatch: true`, `batchStacksWithCache: true`): 50% off Standard input, output, and cached input/write rates across all four models (`gpt-6.3-astra` $4.00/$20.00, cached read $0.20; `gpt-6.2-sol` $1.00/$5.00, cached read $0.05; `gpt-6.1-terra` $0.50/$2.50, cached read $0.025; `gpt-6-luna` $0.05/$0.25, cached read $0.005). Note: `gpt-6.3-astra` and `gpt-6.2-sol` support Batch API only (no Flex processing); long context (>272k input tokens) doubles input/cache rates and applies 1.5x to output rates. https://developers.openai.com/api/docs/pricing checked 2026-12-17

---

## Anthropic

checked 2026-12-17

- `claude-fable-5-2`: input $8.00 / output $40.00 per 1M tokens https://platform.claude.com/docs/en/about-claude/pricing
- `claude-opus-5-5`: input $4.00 / output $20.00 per 1M tokens https://platform.claude.com/docs/en/about-claude/pricing
- `claude-sonnet-5-5`: input $2.00 / output $10.00 per 1M tokens https://platform.claude.com/docs/en/about-claude/pricing
- `claude-haiku-5-5`: input $0.10 / output $0.50 per 1M tokens (for prompts ≤100,000 tokens; >100,000 tokens billed at $0.50 input / $2.50 output) https://platform.claude.com/docs/en/about-claude/pricing

- Prompt caching:
  - `claude-fable-5-2`: write (5m) $10.00 (`1.25x`) / write (1h) $16.00 (`2.0x`) / read $0.20 (`0.025x`) per 1M tokens https://platform.claude.com/docs/en/about-claude/pricing checked 2026-12-17
  - `claude-opus-5-5`: write (5m) $5.00 (`1.25x`) / write (1h) $8.00 (`2.0x`) / read $0.20 (`0.05x`) per 1M tokens https://platform.claude.com/docs/en/about-claude/pricing checked 2026-12-17
  - `claude-sonnet-5-5`: write (5m) $2.50 (`1.25x`) / write (1h) $4.00 (`2.0x`) / read $0.10 (`0.05x`) per 1M tokens https://platform.claude.com/docs/en/about-claude/pricing checked 2026-12-17
  - `claude-haiku-5-5`: write (5m) $0.125 (`1.25x`) / write (1h) $0.20 (`2.0x`) / read $0.01 (`0.10x`) per 1M tokens (≤100k prompts) https://platform.claude.com/docs/en/about-claude/pricing checked 2026-12-17
- Batch API (`supportsBatch: true`, `batchStacksWithCache: true`): Flat 50% discount across input, output, cache writes, and cache reads, explicitly documented to stack with prompt caching (`claude-fable-5-2` $4.00/$20.00; `claude-opus-5-5` $2.00/$10.00; `claude-sonnet-5-5` $1.00/$5.00; `claude-haiku-5-5` $0.05/$0.25 ≤100k). US-only residency (`inference_geo: "us"`) adds a 1.1x multiplier on Claude 4.6+. https://platform.claude.com/docs/en/about-claude/pricing checked 2026-12-17

---

## Google (Gemini)

checked 2026-12-17

- `gemini-4-carbon`: input $4.00 / output $20.00 per 1M tokens (Paid tier only; note `gemini-4-argon` was deprecated and auto-routes to `gemini-4-carbon` effective Dec 15, 2026) https://aistudio.google.com/docs/pricing
- `gemini-4-neon`: input $3.00 / output $15.00 per 1M tokens (Paid tier only) https://aistudio.google.com/docs/pricing
- `gemini-3.8-flash`: input $0.75 / output $3.75 per 1M tokens (introductory through Dec 31, 2026; increases to $1.50 input / $7.50 output starting Jan 1, 2027; Free Tier available) https://aistudio.google.com/docs/pricing
- `gemini-3.5-flash-lite`: input $0.30 / output $2.50 per 1M tokens (active Flash-Lite endpoint with no announced shutdown date; used as TokenTrim's Free Tier intake parser; replaces `gemini-3.1-flash-lite` which is $0.25/$1.50 and scheduled for shutdown on May 7, 2027) https://aistudio.google.com/docs/pricing and https://aistudio.google.com/docs/deprecations

- Prompt caching:
  - `gemini-4-carbon`: write $0 (implicit caching only as of 2026-12-17; 1.25x cache write pricing starts Jan 12, 2027) / read $0.20 (`0.05x`) per 1M tokens https://aistudio.google.com/docs/pricing checked 2026-12-17
  - `gemini-4-neon`: write $0 (implicit caching only as of 2026-12-17; 1.25x cache write pricing starts Jan 12, 2027) / read $0.15 (`0.05x`) per 1M tokens https://aistudio.google.com/docs/pricing checked 2026-12-17
  - `gemini-3.8-flash`: read $0.075 (`0.10x`) per 1M tokens + storage $0.50 / 1M tokens / hr through Dec 31, 2026 (increasing to $0.15 read and $1.00 / 1M tokens / hr storage starting Jan 1, 2027) https://aistudio.google.com/docs/pricing checked 2026-12-17
  - `gemini-3.5-flash-lite`: read $0.03 (`0.10x`) per 1M tokens + storage $1.00 / 1M tokens / hr https://aistudio.google.com/docs/pricing checked 2026-12-17
- Batch API (`supportsBatch: true`, `batchStacksWithCache: true`): 50% off Standard input, output, and cached read rates across all four models (`gemini-4-carbon` $2.00/$10.00, cache read $0.10; `gemini-4-neon` $1.50/$7.50, cache read $0.075; `gemini-3.8-flash` $0.375/$1.875, cache read $0.0375; `gemini-3.5-flash-lite` $0.15/$1.25, cache read $0.015; cache storage fees remain at listed hourly rates). https://aistudio.google.com/docs/pricing checked 2026-12-17
- Free Tier Rate Limits (Intake Parser): Per https://aistudio.google.com/docs/rate-limits (checked 2026-12-17), Free Tier RPM/TPM/RPD for Gemini 3.x / Flash-Lite text models are governed dynamically per project in the Google AI Studio Rate Limits dashboard (resetting midnight Pacific Time), and Free Tier prompts may be used to improve Google products.

---

## Mistral

checked 2026-12-17

- `mistral-large-4-0`: input $0.70 / output $2.10 per 1M tokens https://docs.mistral.ai/models/mistral-large-4-0
- `mistral-small-4-0-26-03`: input $0.15 / output $0.60 per 1M tokens https://docs.mistral.ai/models/mistral-small-4-0-26-03
- `ministral-3-14b-25-12`: input $0.20 / output $0.20 per 1M tokens https://docs.mistral.ai/models/ministral-3-14b-25-12
- `ministral-3-3b-25-12`: input $0.10 / output $0.10 per 1M tokens https://docs.mistral.ai/models/ministral-3-3b-25-12

- Prompt caching:
  - `mistral-large-4-0`: write $0 (implicit/keyed prefix via `prompt_cache_key`, 64-token cache blocks) / read $0.07 (`0.10x`) per 1M tokens https://docs.mistral.ai/models/mistral-large-4-0 and https://docs.mistral.ai/inference/conversations/advanced/prompt-caching checked 2026-12-17
  - `mistral-small-4-0-26-03`, `ministral-3-14b-25-12`, `ministral-3-3b-25-12`: no cached input rate is listed on their individual model cards (conservatively modeled as `supportsCaching: false`, 0% caching savings).
- Batch API (`supportsBatch: true`, `batchStacksWithCache: false`): All four models explicitly display the `Batching` capability on their official model pages (`docs.mistral.ai/models/*`), and Mistral Batch Processing applies a flat **50% discount** (`https://docs.mistral.ai/inference/batch-processing`). Batch+cache stacking is not documented, so `batchStacksWithCache` is conservatively set to `false`.
- Deprecation notes: `mistral-large-3-25-12` (deprecated since October 31, 2026 per `https://docs.mistral.ai/models/mistral-large-3-25-12`, retiring April 30, 2027) and `mistral-medium-3-5-26-04` (deprecated since October 31, 2026 per `https://docs.mistral.ai/models/mistral-medium-3-5-26-04`, retiring April 30, 2027) are excluded in favor of `mistral-large-4-0`.

---

## DeepSeek

checked 2026-12-17

- `deepseek-v4-pro` (`DeepSeek-V4-Pro-0813`): input $1.32 / output $3.96 per 1M tokens (Peak list rate; Off-Peak $0.66 / $1.98) https://api-docs.deepseek.com/quick_start/pricing/
- `deepseek-flash` (`DeepSeek-V4.1-Flash-1214`): input $0.30 / output $1.20 per 1M tokens (Peak list rate; Off-Peak $0.15 / $0.60) https://api-docs.deepseek.com/quick_start/pricing/

- Prompt caching (`supportsCaching: true`):
  - `deepseek-v4-pro`: write $0 (automatic context caching, no separate write fee) / read $0.044 Peak (`~0.033x`) / $0.022 Off-Peak per 1M tokens https://api-docs.deepseek.com/quick_start/pricing/ checked 2026-12-17
  - `deepseek-flash`: write $0 (automatic context caching, no separate write fee) / read $0.006 Peak (`0.02x`) / $0.003 Off-Peak per 1M tokens https://api-docs.deepseek.com/quick_start/pricing/ checked 2026-12-17
- Batch API (`supportsBatch: false`, `batchStacksWithCache: false`): DeepSeek has **no formal 24-hour asynchronous Batch API**. Instead, it applies a **50% Off-Peak discount** outside Peak hours (`01:00–04:00` and `06:00–10:00 UTC` Mon–Fri, excluding Chinese public holidays). TokenTrim uses Peak rates as the deterministic list baseline and sets `supportsBatch: false` (0% Batch API savings) while surfacing the Off-Peak window in the model's trade-off note.
- Lineup & Retirement Note: DeepSeek currently serves only **2 active API models** (`deepseek-v4-pro` and `deepseek-flash`). Legacy `deepseek-chat` and `deepseek-reasoner` were retired July 24, 2026, and `deepseek-v4-flash` / `deepseek-v4-flash-vision-exp` were retired Sep 10, 2026 (routing to `DeepSeek-V4.1-Flash-1214`). TokenTrim does not fabricate a 3rd DeepSeek tier.

---

## Together AI (Hosted Open-Weight Models)

checked 2026-12-17

- `moonshotai/Kimi-K3.1-Pro` *(Flagship)*: input $2.00 / output $10.00 per 1M tokens https://docs.together.ai/docs/serverless/models (alternative flagship `moonshotai/Kimi-K3` is $3.00 / $15.00, cached $0.30)
- `meta-models/Muse-Spark-Open-816B-A42B` *(Flagship)*: input $1.25 / output $4.25 per 1M tokens https://docs.together.ai/docs/serverless/models
- `meta-models/Muse-Glimmer-30B` *(Mid-tier)*: input $0.35 / output $1.50 per 1M tokens https://docs.together.ai/docs/serverless/models
- `zai-org/GLM-5.3-Flash` *(Smallest)*: input $0.15 / output $0.50 per 1M tokens https://docs.together.ai/docs/serverless/models
- `Qwen/Qwen3.5-9B` *(Smallest)*: input $0.17 / output $0.25 per 1M tokens https://docs.together.ai/docs/serverless/models

- Prompt caching (automatic serverless KV-prefix caching, best-effort ~1h TTL, no separate write fee; https://docs.together.ai/docs/inference/chat/prompt-caching):
  - `moonshotai/Kimi-K3.1-Pro`: write $0 / read $0.20 (`0.10x`) per 1M tokens https://docs.together.ai/docs/serverless/models checked 2026-12-17
  - `meta-models/Muse-Spark-Open-816B-A42B`: write $0 / read $0.15 (`0.12x`) per 1M tokens https://docs.together.ai/docs/serverless/models checked 2026-12-17
  - `meta-models/Muse-Glimmer-30B`: write $0 / read $0.04 (`~0.114x`) per 1M tokens https://docs.together.ai/docs/serverless/models checked 2026-12-17
  - `zai-org/GLM-5.3-Flash`: write $0 / read $0.03 (`0.20x`) per 1M tokens https://docs.together.ai/docs/serverless/models checked 2026-12-17
  - `Qwen/Qwen3.5-9B`: prompt caching discount not offered (`-` on serverless rate table; `supportsCaching: false`). https://docs.together.ai/docs/serverless/models checked 2026-12-17
- Batch API (`supportsBatch: false`, `batchStacksWithCache: false`): Per https://docs.together.ai/docs/inference/batch/overview (checked 2026-12-17), Together AI's 50% Batch discount applies **only** to `openai/whisper-large-v3` and `nvidia/parakeet-tdt-0.6b-v3`; text/chat serverless models run Batch jobs at standard real-time rates (`0%` discount). US-only geo-pinned endpoints (`us-api.together.ai`) add +25% over global serverless rates; TokenTrim uses global serverless rates.
