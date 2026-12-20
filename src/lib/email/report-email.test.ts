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
});
