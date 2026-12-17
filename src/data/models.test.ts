import { describe, expect, it } from "vitest";
import { BENCHMARK_SOURCES, MODELS, getQualifiedTasks, type ProviderId } from "./models";

describe("Verified Model Catalog (Day 1 integrity checks)", () => {
  it("covers at least 6 required providers and at least 18 distinct models", () => {
    const providers = new Set(MODELS.map((m) => m.provider));
    const expectedProviders: ProviderId[] = [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "together",
    ];

    for (const provider of expectedProviders) {
      expect(providers.has(provider)).toBe(true);
    }

    const uniqueIds = new Set(MODELS.map((m) => m.id));
    expect(uniqueIds.size).toBe(MODELS.length);
    expect(MODELS.length).toBeGreaterThanOrEqual(18);
  });

  it("represents DeepSeek honestly with 2 active models and zero batch discount", () => {
    const deepseek = MODELS.filter((m) => m.provider === "deepseek");
    expect(deepseek).toHaveLength(2);
    for (const model of deepseek) {
      expect(model.supportsBatch).toBe(false);
      expect(model.batchDiscount).toBe(0);
    }
  });

  it("models Together AI text batch discounts as unsupported (0%)", () => {
    const together = MODELS.filter((m) => m.provider === "together");
    expect(together.length).toBeGreaterThanOrEqual(3);
    for (const model of together) {
      expect(model.supportsBatch).toBe(false);
      expect(model.batchDiscount).toBe(0);
      expect(model.batchStacksWithCache).toBe(false);
    }
  });

  it("enforces valid pricing, benchmark sources, and task qualification metadata on every entry", () => {
    for (const model of MODELS) {
      expect(model.inputPricePer1M).toBeGreaterThan(0);
      expect(model.outputPricePer1M).toBeGreaterThan(0);
      if (model.supportsCaching) {
        expect(model.cacheReadPricePer1M).not.toBeNull();
        expect(model.cacheReadPricePer1M!).toBeLessThan(model.inputPricePer1M);
      } else {
        expect(model.cacheReadPricePer1M).toBeNull();
      }
      expect(model.benchmarkSourceIds.length).toBeGreaterThan(0);
      for (const sourceId of model.benchmarkSourceIds) {
        expect(BENCHMARK_SOURCES[sourceId]).toBeDefined();
      }
      expect(getQualifiedTasks(model).length).toBeGreaterThan(0);
    }
  });
});
