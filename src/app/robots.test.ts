import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots metadata route", () => {
  it("allows root crawling while explicitly disallowing /r/ and /api/", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

    expect(rules.length).toBeGreaterThan(0);
    const wildcardRule = rules.find((rule) => rule.userAgent === "*");
    expect(wildcardRule).toBeDefined();
    expect(wildcardRule?.allow).toBe("/");
    expect(wildcardRule?.disallow).toEqual(expect.arrayContaining(["/r/", "/api/"]));
  });
});
