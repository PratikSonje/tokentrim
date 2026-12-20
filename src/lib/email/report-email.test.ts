import { describe, expect, it } from "vitest";
import { PRICING_CHECKED_DATE } from "@/data/models";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import { buildReportEmail } from "./report-email";

describe("buildReportEmail", () => {
  it("HTML-escapes user-supplied name, company, and workload labels and sanitizes CRLF headers", () => {
    const result = calculateWorkloadCost([
      {
        id: "l1",
        label: '<script>alert("xss")</script> & "Support"',
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 1_800,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 65,
        deferrableShare: 0,
      },
    ]);

    const built = buildReportEmail({
      result,
      shareUrl: "https://tokentrim.example.com/r/abc123_XYZ",
      pricingCheckedAt: PRICING_CHECKED_DATE,
      name: "Alice <img src=x onerror=alert(1)>\r\nBcc: evil@attacker.test",
      company: "Acme & 'Co' <script>bad()</script>",
    });

    expect(built.subject).not.toMatch(/[\r\n]/);
    expect(built.html).not.toContain("<script>");
    expect(built.html).not.toContain("<img src=x");
    expect(built.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &quot;Support&quot;");
    expect(built.html).toContain("Acme &amp; &#39;Co&#39; &lt;script&gt;bad()&lt;/script&gt;");
    expect(built.html).toContain("https://tokentrim.example.com/r/abc123_XYZ");
    expect(built.html).toContain(PRICING_CHECKED_DATE);
    expect(built.text).toContain("https://tokentrim.example.com/r/abc123_XYZ");
    expect(built.text).toContain("Self-serve API savings (Levers 1-4):");
    expect(built.text).toContain("+ Meterline 20% committed capacity total savings:");
  });

  it("uses mobile-safe stacked layout, non-breaking button arrow, and consistent 2-decimal currency formatting", () => {
    const baseResult = calculateWorkloadCost([
      {
        id: "l1",
        label: "Support chat",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 1_800,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 65,
        deferrableShare: 0,
      },
    ]);

    // Override dollar totals with values that previously dropped trailing zeros (e.g. .2 / .4 / .0)
    const resultWithTrailingZeroDecimals = {
      ...baseResult,
      baselineSpend: 3_000,
      selfServeSavings: 2_000.5,
      selfServeOptimisedSpend: 999.5,
      totalSavings: 2_675.2,
      optimisedSpend: 324.8,
      annualSavings: 32_102.4,
    };

    const built = buildReportEmail({
      result: resultWithTrailingZeroDecimals,
      shareUrl: "https://tokentrim.example.com/r/abc123_XYZ_long_report_id",
      pricingCheckedAt: PRICING_CHECKED_DATE,
    });

    // Consistent 2-decimal formatting across subject, HTML, and plain text
    expect(built.subject).toContain("$2,675.20/mo");
    expect(built.subject).toContain("$32,102.40/yr");
    expect(built.html).toContain("$3,000.00/mo");
    expect(built.html).toContain("$36,000.00/yr");
    expect(built.html).toContain("$2,000.50/mo");
    expect(built.html).toContain("$999.50/mo optimised");
    expect(built.html).toContain("$2,675.20/mo");
    expect(built.html).toContain("$32,102.40/yr total");
    expect(built.text).toContain("$3,000.00/mo ($36,000.00/yr)");
    expect(built.text).toContain("$2,675.20/mo ($32,102.40/yr)");

    // Mobile-safe layout without 3-column squeeze or nowrap overflow
    expect(built.html).toContain('name="viewport"');
    expect(built.html).toContain("@media only screen and (max-width: 600px)");
    expect(built.html).toContain("max-width: 600px");
    expect(built.html).not.toContain("width: 33.33%");
    expect(built.html).not.toContain("white-space: nowrap");
    expect(built.html).toContain("overflow-wrap: anywhere");
    expect(built.html).toContain("View Full Interactive Report&nbsp;&rarr;");
  });
});
