import { describe, expect, it } from "vitest";
import {
  ShareUrlError,
  buildShareUrl,
  resolveMetadataBase,
  resolveShareOrigin,
} from "./request";

describe("buildShareUrl and resolveShareOrigin", () => {
  it("prefers NEXT_PUBLIC_APP_URL, strips trailing slashes and paths, and ignores untrusted request origins", () => {
    const url = buildShareUrl(
      "ReportId_1234567890",
      "https://evil-phishing.example/api/leads",
      {
        NODE_ENV: "production",
        NEXT_PUBLIC_APP_URL: "https://tokentrim.example.com/subpath///",
      },
    );

    expect(url).toBe("https://tokentrim.example.com/r/ReportId_1234567890");
  });

  it("rejects non-http(s) and credential-bearing NEXT_PUBLIC_APP_URL values without falling back to requestUrl", () => {
    for (const badUrl of [
      "javascript:alert(1)",
      "ftp://tokentrim.example.com",
      "ws://tokentrim.example.com",
      "https://user:pass@tokentrim.example.com",
      "not-a-valid-url",
    ]) {
      expect(() =>
        resolveShareOrigin("http://localhost:3000/api/leads", {
          NODE_ENV: "production",
          NEXT_PUBLIC_APP_URL: badUrl,
        }),
      ).toThrow(ShareUrlError);
    }
  });

  it("falls back to trusted Vercel deployment host env vars when NEXT_PUBLIC_APP_URL is unset", () => {
    const fromProdHost = buildShareUrl(
      "ReportId_1234567890",
      "https://evil-host.example/api/leads",
      {
        NODE_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "tokentrim.vercel.app/",
      },
    );
    expect(fromProdHost).toBe(
      "https://tokentrim.vercel.app/r/ReportId_1234567890",
    );

    const fromPreviewUrl = buildShareUrl(
      "ReportId_1234567890",
      "https://evil-host.example/api/leads",
      {
        NODE_ENV: "production",
        VERCEL_URL: "tokentrim-preview.vercel.app",
      },
    );
    expect(fromPreviewUrl).toBe(
      "https://tokentrim-preview.vercel.app/r/ReportId_1234567890",
    );
  });

  it("fails closed in production for untrusted non-loopback request origins while allowing loopback", () => {
    expect(() =>
      buildShareUrl(
        "ReportId_1234567890",
        "https://phishing-host.example/api/leads",
        { NODE_ENV: "production" },
      ),
    ).toThrow(ShareUrlError);

    expect(
      buildShareUrl(
        "ReportId_1234567890",
        "http://localhost:3000/api/leads",
        { NODE_ENV: "production" },
      ),
    ).toBe("http://localhost:3000/r/ReportId_1234567890");
  });

  it("rejects non-http(s) request URLs in any environment", () => {
    expect(() =>
      buildShareUrl("ReportId_1234567890", "javascript:alert(1)", {
        NODE_ENV: "test",
      }),
    ).toThrow(ShareUrlError);
  });
});

describe("resolveMetadataBase", () => {
  it("uses NEXT_PUBLIC_APP_URL when valid, falls back to Vercel host, and never throws when unset or invalid", () => {
    expect(
      resolveMetadataBase({
        NEXT_PUBLIC_APP_URL: "https://tokentrim.example.com/path/",
      }).toString(),
    ).toBe("https://tokentrim.example.com/");

    expect(
      resolveMetadataBase({
        NEXT_PUBLIC_APP_URL: "javascript:alert(1)",
        VERCEL_PROJECT_PRODUCTION_URL: "tokentrim.vercel.app",
      }).toString(),
    ).toBe("https://tokentrim.vercel.app/");

    expect(resolveMetadataBase({}).toString()).toBe("http://localhost:3000/");
    expect(
      resolveMetadataBase({ NEXT_PUBLIC_APP_URL: "not-a-valid-url" }).toString(),
    ).toBe("http://localhost:3000/");
  });
});
