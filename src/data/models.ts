export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type CatalogTier = "flagship" | "mid-tier" | "smallest";

export type TaskType =
  | "chat"
  | "classification/extraction"
  | "summarisation"
  | "code generation"
  | "RAG/Q&A"
  | "agentic/multi-step";

export type QualityRequirement =
  | "must stay frontier"
  | "good enough is fine"
  | "cheapest that works";

export type BenchmarkSourceId =
  | "aa-index"
  | "lmarena"
  | "swebench"
  | "tbench"
  | "bfcl-v4"
  | "openai-docs"
  | "claude-docs"
  | "gemini-docs"
  | "mistral-docs"
  | "deepseek-docs"
  | "together-docs";

export interface BenchmarkSource {
  id: BenchmarkSourceId;
  name: string;
  url: string;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  displayName: string;
  catalogTier: CatalogTier;
  /** USD per 1M standard input tokens */
  inputPricePer1M: number;
  /** USD per 1M standard output tokens */
  outputPricePer1M: number;
  supportsCaching: boolean;
  /** USD per 1M cached input read tokens (null if caching unsupported) */
  cacheReadPricePer1M: number | null;
  /** Multiplier applied to base input price on cache write (e.g. 1.25 for 5m/30m write, 1.0 when no write surcharge) */
  cacheWriteMultiplier: number;
  supportsBatch: boolean;
  /** Fractional discount on standard token rates for 24h batch jobs (e.g. 0.5 = 50% off) */
  batchDiscount: number;
  /** Whether the provider explicitly documents batch discounts stacking with prompt caching */
  batchStacksWithCache: boolean;
  /** Per-task qualification tier; omitting a task marks the model unqualified for that task */
  taskTiers: Partial<Record<TaskType, QualityRequirement>>;
  benchmarkSourceIds: BenchmarkSourceId[];
  tradeoffNote: string;
  disqualificationNotes?: Partial<Record<TaskType, string>>;
  sourceUrl: string;
  checkedDate: string;
}

export const PRICING_CHECKED_DATE = "2026-12-17";

export const TASK_TYPES: readonly TaskType[] = [
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
] as const;

export const QUALITY_REQUIREMENTS: readonly QualityRequirement[] = [
  "must stay frontier",
  "good enough is fine",
  "cheapest that works",
] as const;

export const BENCHMARK_SOURCES: Record<BenchmarkSourceId, BenchmarkSource> = {
  "aa-index": {
    id: "aa-index",
    name: "Artificial Analysis Intelligence Index",
    url: "https://artificialanalysis.ai/leaderboards/models",
  },
  lmarena: {
    id: "lmarena",
    name: "LMArena Chatbot Arena",
    url: "https://arena.ai",
  },
  swebench: {
    id: "swebench",
    name: "SWE-bench Verified",
    url: "https://www.swebench.com/",
  },
  tbench: {
    id: "tbench",
    name: "Terminal-Bench 4.1",
    url: "https://www.tbench.ai/",
  },
  "bfcl-v4": {
    id: "bfcl-v4",
    name: "Berkeley Function Calling Leaderboard V4",
    url: "https://gorilla.cs.berkeley.edu/leaderboard.html",
  },
  "openai-docs": {
    id: "openai-docs",
    name: "OpenAI Models & Pricing Docs",
    url: "https://developers.openai.com/api/docs/pricing",
  },
  "claude-docs": {
    id: "claude-docs",
    name: "Anthropic Claude Models Overview",
    url: "https://platform.claude.com/docs/en/models/overview",
  },
  "gemini-docs": {
    id: "gemini-docs",
    name: "Google Gemini Models & Pricing Docs",
    url: "https://aistudio.google.com/docs/models",
  },
  "mistral-docs": {
    id: "mistral-docs",
    name: "Mistral Models Catalog",
    url: "https://docs.mistral.ai/models",
  },
  "deepseek-docs": {
    id: "deepseek-docs",
    name: "DeepSeek API Models & Pricing",
    url: "https://api-docs.deepseek.com/quick_start/pricing/",
  },
  "together-docs": {
    id: "together-docs",
    name: "Together AI Serverless Catalog",
    url: "https://docs.together.ai/docs/serverless/models",
  },
};

function allTasksAt(tier: QualityRequirement): Record<TaskType, QualityRequirement> {
  return {
    chat: tier,
    "classification/extraction": tier,
    summarisation: tier,
    "code generation": tier,
    "RAG/Q&A": tier,
    "agentic/multi-step": tier,
  };
}

export const MODELS: readonly ModelSpec[] = [
  // OpenAI (4 models)
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    providerLabel: "OpenAI",
    displayName: "GPT-6.3 Astra",
    catalogTier: "flagship",
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.4,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["aa-index", "tbench", "swebench", "bfcl-v4", "openai-docs"],
    tradeoffNote:
      "Top frontier reasoning & Terminal-Bench leader; short-context rates apply ≤272k input tokens and Batch API is supported (no Flex).",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    providerLabel: "OpenAI",
    displayName: "GPT-6.2 Sol",
    catalogTier: "mid-tier",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.1,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("good enough is fine"),
    benchmarkSourceIds: ["aa-index", "swebench", "bfcl-v4", "openai-docs"],
    tradeoffNote:
      "Balanced GPT-6 workhorse at 75% lower list price than Astra; supports 95% cache reads and 50% Batch discount (≤272k short context).",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    providerLabel: "OpenAI",
    displayName: "GPT-6.1 Terra",
    catalogTier: "mid-tier",
    inputPricePer1M: 1.0,
    outputPricePer1M: 5.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.05,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("good enough is fine"),
    benchmarkSourceIds: ["openai-docs", "aa-index"],
    tradeoffNote:
      "Fast mid-tier OpenAI option; halves Sol pricing while preserving 95% cache read discounts and 50% Batch API support.",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    providerLabel: "OpenAI",
    displayName: "GPT-6 Luna",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.5,
    supportsCaching: true,
    cacheReadPricePer1M: 0.01,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: {
      chat: "cheapest that works",
      "classification/extraction": "cheapest that works",
      summarisation: "cheapest that works",
      "RAG/Q&A": "cheapest that works",
      "code generation": "cheapest that works",
    },
    benchmarkSourceIds: ["openai-docs"],
    tradeoffNote:
      "Ultra-low-cost GPT-6 budget model with 90% cache reads and 50% Batch; best for high-volume structured and single-turn workloads.",
    disqualificationNotes: {
      "agentic/multi-step":
        "Excluded from agentic/multi-step due to lack of frontier multi-turn tool-recovery parity (escalates to mid-tier).",
    },
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Anthropic (4 models)
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    providerLabel: "Anthropic",
    displayName: "Claude Fable 5.2",
    catalogTier: "flagship",
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.2,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["aa-index", "lmarena", "tbench", "swebench", "claude-docs"],
    tradeoffNote:
      "Highest-intelligence Claude flagship with 0.025x cache reads; Batch 50% discount stacks explicitly with prompt caching.",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    displayName: "Claude Opus 5.5",
    catalogTier: "flagship",
    inputPricePer1M: 4.0,
    outputPricePer1M: 20.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.2,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["aa-index", "tbench", "swebench", "bfcl-v4", "claude-docs"],
    tradeoffNote:
      "Flagship agentic coding & tool-use model at half Fable 5.2's list rate; stacks 50% Batch with 95% cache reads.",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    displayName: "Claude Sonnet 5.5",
    catalogTier: "mid-tier",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.1,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("good enough is fine"),
    benchmarkSourceIds: ["swebench", "bfcl-v4", "claude-docs"],
    tradeoffNote:
      "Strong mid-tier coding & tool-use balance at 50% below Opus 5.5; stacks 50% Batch with 95% cache reads.",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    displayName: "Claude Haiku 5.5",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.5,
    supportsCaching: true,
    cacheReadPricePer1M: 0.01,
    cacheWriteMultiplier: 1.25,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: {
      chat: "cheapest that works",
      "classification/extraction": "cheapest that works",
      summarisation: "cheapest that works",
      "RAG/Q&A": "cheapest that works",
      "code generation": "cheapest that works",
    },
    benchmarkSourceIds: ["claude-docs"],
    tradeoffNote:
      "Fastest Claude tier for ≤100k prompts ($0.50/$2.50 above 100k); stacks 50% Batch with 90% cache reads.",
    disqualificationNotes: {
      "agentic/multi-step":
        "Positioned for classification, extraction, and routing rather than open-ended multi-step agent loops.",
    },
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Google Gemini (4 models)
  {
    id: "gemini-4-carbon",
    provider: "google",
    providerLabel: "Google",
    displayName: "Gemini 4 Carbon",
    catalogTier: "flagship",
    inputPricePer1M: 4.0,
    outputPricePer1M: 20.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.2,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["aa-index", "tbench", "gemini-docs"],
    tradeoffNote:
      "Strongest Gemini reasoning model (replaces deprecated gemini-4-argon on Dec 15, 2026); implicit caching only until 1.25x cache writes begin Jan 12, 2027.",
    sourceUrl: "https://aistudio.google.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-4-neon",
    provider: "google",
    providerLabel: "Google",
    displayName: "Gemini 4 Neon",
    catalogTier: "flagship",
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.15,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["aa-index", "swebench", "gemini-docs"],
    tradeoffNote:
      "25% cheaper than Carbon with fast frontier completion; 1.25x cache write fees start Jan 12, 2027 and Batch stacks with cache reads.",
    sourceUrl: "https://aistudio.google.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    providerLabel: "Google",
    displayName: "Gemini 3.8 Flash",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.75,
    outputPricePer1M: 3.75,
    supportsCaching: true,
    cacheReadPricePer1M: 0.075,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: allTasksAt("good enough is fine"),
    benchmarkSourceIds: ["gemini-docs"],
    tradeoffNote:
      "Introductory pricing ($0.75/$3.75 + $0.50/1M/hr cache storage) runs through Dec 31, 2026 before doubling to $1.50/$7.50 (+ $1.00/1M/hr storage) on Jan 1, 2027.",
    sourceUrl: "https://aistudio.google.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    providerLabel: "Google",
    displayName: "Gemini 3.5 Flash-Lite",
    catalogTier: "smallest",
    inputPricePer1M: 0.3,
    outputPricePer1M: 2.5,
    supportsCaching: true,
    cacheReadPricePer1M: 0.03,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    taskTiers: {
      chat: "cheapest that works",
      "classification/extraction": "cheapest that works",
      summarisation: "cheapest that works",
      "RAG/Q&A": "cheapest that works",
      "code generation": "cheapest that works",
    },
    benchmarkSourceIds: ["gemini-docs"],
    tradeoffNote:
      "Active Flash-Lite model with no announced shutdown (replaces gemini-3.1-flash-lite at $0.25/$1.50, shutting down May 7, 2027); incurs $1.00/1M/hr cache storage.",
    disqualificationNotes: {
      "agentic/multi-step":
        "Optimized for high-volume extraction/translation rather than complex multi-step agentic loops.",
    },
    sourceUrl: "https://aistudio.google.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Mistral (4 models)
  {
    id: "mistral-large-4-0",
    provider: "mistral",
    providerLabel: "Mistral",
    displayName: "Mistral Large 4",
    catalogTier: "flagship",
    inputPricePer1M: 0.7,
    outputPricePer1M: 2.1,
    supportsCaching: true,
    cacheReadPricePer1M: 0.07,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["lmarena", "aa-index", "tbench", "mistral-docs"],
    tradeoffNote:
      "Open-weight 1050B/52B MoE flagship at mid-tier pricing ($0.07 cached via prompt_cache_key, 50% Batch API); trails closed flagships on Terminal-Bench.",
    sourceUrl: "https://docs.mistral.ai/models/mistral-large-4-0",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral-small-4-0-26-03",
    provider: "mistral",
    providerLabel: "Mistral",
    displayName: "Mistral Small 4",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.6,
    supportsCaching: false,
    cacheReadPricePer1M: null,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    taskTiers: allTasksAt("good enough is fine"),
    benchmarkSourceIds: ["mistral-docs"],
    tradeoffNote:
      "Unifies Instruct, Magistral & Devstral in a 119B/6.5B MoE with 50% Batch; no model-card cached input discount listed (0% caching assumed).",
    sourceUrl: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "ministral-3-14b-25-12",
    provider: "mistral",
    providerLabel: "Mistral",
    displayName: "Ministral 3 (14B)",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.2,
    outputPricePer1M: 0.2,
    supportsCaching: false,
    cacheReadPricePer1M: null,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    taskTiers: {
      chat: "good enough is fine",
      "classification/extraction": "good enough is fine",
      summarisation: "good enough is fine",
      "RAG/Q&A": "good enough is fine",
      "code generation": "good enough is fine",
    },
    benchmarkSourceIds: ["mistral-docs"],
    tradeoffNote:
      "Symmetric $0.20/$0.20 edge-capable model with 50% Batch discount; output-heavy tasks see standout savings.",
    disqualificationNotes: {
      "agentic/multi-step":
        "Excluded from complex multi-step agentic workflows (judgment call based on 14B parameter scale).",
    },
    sourceUrl: "https://docs.mistral.ai/models/ministral-3-14b-25-12",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "ministral-3-3b-25-12",
    provider: "mistral",
    providerLabel: "Mistral",
    displayName: "Ministral 3 (3B)",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.1,
    supportsCaching: false,
    cacheReadPricePer1M: null,
    cacheWriteMultiplier: 1.0,
    supportsBatch: true,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    taskTiers: {
      chat: "cheapest that works",
      "classification/extraction": "cheapest that works",
      summarisation: "cheapest that works",
      "RAG/Q&A": "cheapest that works",
    },
    benchmarkSourceIds: ["mistral-docs"],
    tradeoffNote:
      "Ultra-cheap $0.10/$0.10 edge model with 50% Batch; best for lightweight classification, short chat, and simple extraction.",
    disqualificationNotes: {
      "code generation":
        "3B edge model excluded from production code generation due to limited multi-file reasoning depth.",
      "agentic/multi-step":
        "3B edge model excluded from multi-step agentic orchestration.",
    },
    sourceUrl: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // DeepSeek (2 active models — retired models excluded honestly)
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    displayName: "DeepSeek V4 Pro",
    catalogTier: "flagship",
    inputPricePer1M: 1.32,
    outputPricePer1M: 3.96,
    supportsCaching: true,
    cacheReadPricePer1M: 0.044,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["swebench", "deepseek-docs"],
    tradeoffNote:
      "Peak list rates shown ($0.044 auto cache hit); no formal Batch API (uses 50% off-peak window outside 01:00–04:00 & 06:00–10:00 UTC Mon–Fri).",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    displayName: "DeepSeek Flash (V4.1)",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.3,
    outputPricePer1M: 1.2,
    supportsCaching: true,
    cacheReadPricePer1M: 0.006,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: allTasksAt("good enough is fine"),
    benchmarkSourceIds: ["tbench", "deepseek-docs"],
    tradeoffNote:
      "Peak rates shown (98% auto cache-hit discount at $0.006); no formal Batch API (50% off-peak hours instead). DeepSeek serves only 2 active models.",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Together AI — Hosted Open-Weight (5 models)
  {
    id: "moonshotai/Kimi-K3.1-Pro",
    provider: "together",
    providerLabel: "Together AI",
    displayName: "Kimi K3.1 Pro (Together)",
    catalogTier: "flagship",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    supportsCaching: true,
    cacheReadPricePer1M: 0.2,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["tbench", "aa-index", "together-docs"],
    tradeoffNote:
      "Strong open-weight agentic flagship (59.7% Terminal-Bench 4.1) with 90% auto KV caching; Together Batch API offers 0% discount on text models.",
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "meta-models/Muse-Spark-Open-816B-A42B",
    provider: "together",
    providerLabel: "Together AI",
    displayName: "Muse Spark Open 816B (Together)",
    catalogTier: "flagship",
    inputPricePer1M: 1.25,
    outputPricePer1M: 4.25,
    supportsCaching: true,
    cacheReadPricePer1M: 0.15,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: allTasksAt("must stay frontier"),
    benchmarkSourceIds: ["together-docs"],
    tradeoffNote:
      "816B/42B open-weight MoE with 88% auto cache reads; flagship placement is a judgment call pending broader leaderboard data (0% text batch discount).",
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "meta-models/Muse-Glimmer-30B",
    provider: "together",
    providerLabel: "Together AI",
    displayName: "Muse Glimmer 30B (Together)",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.35,
    outputPricePer1M: 1.5,
    supportsCaching: true,
    cacheReadPricePer1M: 0.04,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: {
      chat: "good enough is fine",
      "classification/extraction": "good enough is fine",
      summarisation: "good enough is fine",
      "RAG/Q&A": "good enough is fine",
      "code generation": "good enough is fine",
    },
    benchmarkSourceIds: ["together-docs"],
    tradeoffNote:
      "30B open-weight serverless model with automatic prefix caching (~88.6% read discount); 0% text batch discount on Together AI.",
    disqualificationNotes: {
      "agentic/multi-step":
        "Excluded from open-ended multi-step agent loops (judgment call pending Terminal-Bench / BFCL V4 data).",
    },
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "zai-org/GLM-5.3-Flash",
    provider: "together",
    providerLabel: "Together AI",
    displayName: "GLM-5.3 Flash (Together)",
    catalogTier: "smallest",
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.5,
    supportsCaching: true,
    cacheReadPricePer1M: 0.03,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: {
      chat: "cheapest that works",
      "classification/extraction": "cheapest that works",
      summarisation: "cheapest that works",
      "RAG/Q&A": "cheapest that works",
      "code generation": "cheapest that works",
    },
    benchmarkSourceIds: ["together-docs"],
    tradeoffNote:
      "Low-cost open-weight model with 1M context, function calling, and 80% auto cache reads; 0% text batch discount on Together AI.",
    disqualificationNotes: {
      "agentic/multi-step":
        "Excluded from multi-step agentic orchestration in favor of mid-tier/flagship models.",
    },
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "Qwen/Qwen3.5-9B",
    provider: "together",
    providerLabel: "Together AI",
    displayName: "Qwen3.5 9B (Together)",
    catalogTier: "smallest",
    inputPricePer1M: 0.17,
    outputPricePer1M: 0.25,
    supportsCaching: false,
    cacheReadPricePer1M: null,
    cacheWriteMultiplier: 1.0,
    supportsBatch: false,
    batchDiscount: 0,
    batchStacksWithCache: false,
    taskTiers: {
      chat: "cheapest that works",
      "classification/extraction": "cheapest that works",
      summarisation: "cheapest that works",
      "RAG/Q&A": "cheapest that works",
    },
    benchmarkSourceIds: ["together-docs"],
    tradeoffNote:
      "Compact 9B open model with low $0.25 output rate; supports neither prompt caching discount nor text Batch API discount on Together AI.",
    disqualificationNotes: {
      "code generation":
        "9B parameter model excluded from code generation without published SWE-bench coverage.",
      "agentic/multi-step":
        "9B parameter model excluded from multi-step agentic execution.",
    },
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedDate: PRICING_CHECKED_DATE,
  },
] as const;

export function getModelById(id: string): ModelSpec | undefined {
  return MODELS.find((model) => model.id === id);
}

export function getQualifiedTasks(model: ModelSpec): TaskType[] {
  return TASK_TYPES.filter((task) => model.taskTiers[task] !== undefined);
}
