import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "./robots";

describe("robots metadata route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows root crawling, disallows /r/ and /api/, and references sitemap.xml", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tokentrim.example.com");

    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

    expect(rules.length).toBeGreaterThan(0);
    const wildcardRule = rules.find((rule) => rule.userAgent === "*");
    expect(wildcardRule).toBeDefined();
    expect(wildcardRule?.allow).toBe("/");
    expect(wildcardRule?.disallow).toEqual(
      expect.arrayContaining(["/r/", "/api/"]),
    );
    expect(config.sitemap).toBe("https://tokentrim.example.com/sitemap.xml");
  });

  it("uses protocol-less Vercel host vars and never throws when env vars are unset", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "tokentrim.vercel.app");
    vi.stubEnv("VERCEL_URL", "");
    expect(robots().sitemap).toBe("https://tokentrim.vercel.app/sitemap.xml");

    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(robots().sitemap).toBe("http://localhost:3000/sitemap.xml");
  });
});
