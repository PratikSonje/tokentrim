import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

describe("sitemap metadata route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists only the public landing page / and never exposes /r/ or /api/", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tokentrim.example.com");

    const entries = sitemap();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.url).toBe("https://tokentrim.example.com/");

    for (const entry of entries) {
      const pathname = new URL(entry.url).pathname;
      expect(pathname).toBe("/");
      expect(pathname.startsWith("/r/")).toBe(false);
      expect(pathname.startsWith("/api/")).toBe(false);
    }
  });

  it("resolves Vercel deployment hostnames cleanly and never throws when env vars are unset", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "tokentrim.vercel.app");
    vi.stubEnv("VERCEL_URL", "");

    const vercelEntries = sitemap();
    expect(vercelEntries).toHaveLength(1);
    expect(vercelEntries[0]?.url).toBe("https://tokentrim.vercel.app/");

    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    const fallbackEntries = sitemap();
    expect(fallbackEntries).toHaveLength(1);
    expect(fallbackEntries[0]?.url).toBe("http://localhost:3000/");
  });
});
