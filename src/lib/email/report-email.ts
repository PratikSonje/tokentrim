import { formatUsd } from "@/components/results/results-helpers";
import { METERLINE_COMMITTED_DISCOUNT, type WorkloadCostResult } from "@/lib/cost-engine";

const MAX_EMAIL_SUMMARY_LINES = 5;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strips CR, LF, and NUL bytes from header/subject values to prevent
 * email header injection.
 */
export function sanitizeHeaderText(value: string): string {
  return value.replace(/[\r\n\0]+/g, " ").replace(/\s+/g, " ").trim();
}

function sanitizeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Fall through to throw explicit error on invalid report link
  }
  throw new Error("Report share URL must be a valid http(s) URL.");
}

export interface BuildReportEmailInput {
  result: WorkloadCostResult;
  shareUrl: string;
  pricingCheckedAt: string;
  name?: string | null;
  company?: string | null;
}

export interface BuiltReportEmail {
  subject: string;
  html: string;
  text: string;
}

export function buildReportEmail({
  result,
  shareUrl,
  pricingCheckedAt,
  name,
  company,
}: BuildReportEmailInput): BuiltReportEmail {
  const safeShareUrl = sanitizeHttpUrl(shareUrl);
  const safePricingDate = sanitizeHeaderText(pricingCheckedAt);
  const trimmedName = name ? sanitizeHeaderText(name) : "";
  const trimmedCompany = company ? sanitizeHeaderText(company) : "";
  const meterlinePct = Math.round(METERLINE_COMMITTED_DISCOUNT * 100);

  const subject = sanitizeHeaderText(
    result.ctaTier === "price-drop-alert"
      ? `Your TokenTrim LLM Cost Audit — ${formatUsd(result.baselineSpend)}/mo Baseline Summary`
      : `Your TokenTrim LLM Cost Audit — Save ${formatUsd(result.totalSavings)}/mo (${formatUsd(result.annualSavings)}/yr)`,
  );

  const greetingText = trimmedName ? `Hi ${trimmedName},` : "Hi there,";
  const contextText = trimmedCompany
    ? `Here is the TokenTrim deterministic LLM cost audit for ${trimmedCompany}.`
    : "Here is your TokenTrim deterministic LLM cost audit.";

  const visibleLines = result.lines.slice(0, MAX_EMAIL_SUMMARY_LINES);
  const remainingCount = Math.max(0, result.lines.length - visibleLines.length);

  const lineRowsHtml = visibleLines
    .map((line) => {
      const safeLabel = escapeHtml(line.label);
      const safeCurrent = escapeHtml(line.currentModel.displayName);
      const safeRecommended = escapeHtml(line.recommendedModel.displayName);
      const safeReason = escapeHtml(line.reason);
      const routingNote =
        line.routingModel && line.routingSplit > 0
          ? ` (+ ${Math.round(line.routingSplit * 100)}% routed to ${escapeHtml(line.routingModel.displayName)})`
          : "";

      return `
        <tr>
          <td style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; vertical-align: top;">
            <div style="font-size: 14px; font-weight: 600; color: #0f172a;">${safeLabel}</div>
            <div style="font-size: 13px; color: #334155; margin-top: 4px;">
              <strong>${safeCurrent}</strong> &rarr; <strong>${safeRecommended}</strong>${routingNote}
            </div>
            <div style="font-size: 12px; color: #475569; margin-top: 4px; line-height: 1.45;">
              ${safeReason}
            </div>
          </td>
          <td style="padding: 12px 0 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; white-space: nowrap; vertical-align: top;">
            <div style="font-size: 14px; font-weight: 600; color: #047857;">Save ${escapeHtml(formatUsd(line.totalSavings))}/mo</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;">${escapeHtml(formatUsd(line.baselineSpend))} &rarr; ${escapeHtml(formatUsd(line.optimisedSpend))}</div>
          </td>
        </tr>
      `;
    })
    .join("");

  const extraLinesHtml =
    remainingCount > 0
      ? `<p style="font-size: 13px; color: #475569; margin: 12px 0 0;">+ ${remainingCount} more workload line${remainingCount === 1 ? "" : "s"} included in your full shareable report.</p>`
      : "";

  const escapedShareUrl = escapeHtml(safeShareUrl);
  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin: 0; padding: 24px 16px; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a;">
    <div style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px;">
      <p style="margin: 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #047857;">
        TokenTrim by Meterline
      </p>
      <h1 style="margin: 8px 0 12px; font-size: 22px; line-height: 1.3; color: #0f172a;">
        Your LLM Cost Optimization Audit
      </h1>
      <p style="margin: 0 0 8px; font-size: 14px; line-height: 1.5; color: #334155;">
        ${escapeHtml(greetingText)}
      </p>
      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #334155;">
        ${escapeHtml(contextText)}
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 24px;">
        <tr>
          <td style="width: 33.33%; padding: 14px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; vertical-align: top;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Baseline Spend</div>
            <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 6px;">${escapeHtml(formatUsd(result.baselineSpend))}/mo</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;">${escapeHtml(formatUsd(result.baselineSpend * 12))}/yr</div>
          </td>
          <td style="width: 8px;"></td>
          <td style="width: 33.33%; padding: 14px; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; vertical-align: top;">
            <div style="font-size: 11px; text-transform: uppercase; color: #065f46; font-weight: 600;">Self-Serve Savings</div>
            <div style="font-size: 18px; font-weight: 700; color: #047857; margin-top: 6px;">${escapeHtml(formatUsd(result.selfServeSavings))}/mo</div>
            <div style="font-size: 12px; color: #065f46; margin-top: 2px;">${escapeHtml(formatUsd(result.selfServeOptimisedSpend))}/mo optimised</div>
          </td>
          <td style="width: 8px;"></td>
          <td style="width: 33.33%; padding: 14px; background-color: #ecfeff; border: 1px solid #a5f3fc; border-radius: 8px; vertical-align: top;">
            <div style="font-size: 11px; text-transform: uppercase; color: #155e75; font-weight: 600;">+ Meterline ${meterlinePct}%</div>
            <div style="font-size: 18px; font-weight: 700; color: #0e7490; margin-top: 6px;">${escapeHtml(formatUsd(result.totalSavings))}/mo</div>
            <div style="font-size: 12px; color: #155e75; margin-top: 2px;">${escapeHtml(formatUsd(result.annualSavings))}/yr total</div>
          </td>
        </tr>
      </table>

      <div style="margin: 0 0 24px;">
        <a href="${escapedShareUrl}" style="display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 20px; border-radius: 8px;">
          View Full Interactive Report &rarr;
        </a>
        <p style="margin: 8px 0 0; font-size: 12px; color: #64748b; word-break: break-all;">
          Permanent share link (zero personal data): <a href="${escapedShareUrl}" style="color: #047857;">${escapedShareUrl}</a>
        </p>
      </div>

      <h2 style="margin: 0 0 8px; font-size: 15px; color: #0f172a;">
        Top Workload Recommendations
      </h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
        ${lineRowsHtml}
      </table>
      ${extraLinesHtml}

      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.55;">
        <strong style="color: #334155;">Honest Disclosures:</strong>
        <ul style="margin: 6px 0 0; padding-left: 18px;">
          <li>Token pricing verified against official provider documentation on ${escapeHtml(safePricingDate)}.</li>
          <li>All 5 savings levers are computed deterministically with zero AI in cost math and zero double-counting.</li>
          <li>Meterline Committed Capacity assumes a flat ${meterlinePct}% discount off list price after self-serve optimizations.</li>
          <li>Your shared URL contains only model volumes and cost metrics — never your email, name, or company.</li>
        </ul>
      </div>
    </div>
  </body>
</html>`;

  const linesText = visibleLines
    .map((line) => {
      const routingSuffix =
        line.routingModel && line.routingSplit > 0
          ? ` (+ ${Math.round(line.routingSplit * 100)}% routed to ${line.routingModel.displayName})`
          : "";
      return `- ${sanitizeHeaderText(line.label)}: ${line.currentModel.displayName} -> ${line.recommendedModel.displayName}${routingSuffix} | Save ${formatUsd(line.totalSavings)}/mo (${formatUsd(line.baselineSpend)} -> ${formatUsd(line.optimisedSpend)})\n  ${sanitizeHeaderText(line.reason)}`;
    })
    .join("\n");

  const extraLinesText =
    remainingCount > 0
      ? `\n+ ${remainingCount} more workload line(s) in your full report.`
      : "";

  const text = [
    "TokenTrim by Meterline — LLM Cost Optimization Audit",
    "",
    greetingText,
    contextText,
    "",
    `Baseline monthly spend: ${formatUsd(result.baselineSpend)}/mo (${formatUsd(result.baselineSpend * 12)}/yr)`,
    `Self-serve API savings (Levers 1-4): ${formatUsd(result.selfServeSavings)}/mo (${formatUsd(result.selfServeOptimisedSpend)}/mo optimised)`,
    `+ Meterline ${meterlinePct}% committed capacity total savings: ${formatUsd(result.totalSavings)}/mo (${formatUsd(result.annualSavings)}/yr)`,
    "",
    `Full shareable report (zero PII): ${safeShareUrl}`,
    "",
    "Top Workload Recommendations:",
    linesText + extraLinesText,
    "",
    "Honest Disclosures:",
    `- Token pricing verified on ${safePricingDate}.`,
    "- All 5 levers are deterministic code with zero double-counting.",
    `- Meterline Committed Capacity assumes a flat ${meterlinePct}% discount off list price after self-serve optimizations.`,
  ].join("\n");

  return { subject, html, text };
}
