import { describe, expect, it } from "vitest";

export const APP_IDENTITY = {
  productName: "TokenTrim",
  companyName: "Meterline",
} as const;

describe("TokenTrim Day 1 smoke test", () => {
  it("exposes the canonical product and company identity", () => {
    expect(APP_IDENTITY.productName).toBe("TokenTrim");
    expect(APP_IDENTITY.companyName).toBe("Meterline");
  });
});
