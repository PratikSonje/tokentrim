import { randomBytes } from "node:crypto";
import { z } from "zod";
import { checkAndConsumeApiRateLimit, getSql, hasDatabaseUrl } from "@/lib/db";
import { buildReportEmail, sendReportEmail } from "@/lib/email";
import {
  extractClientIp,
  readJsonBodyWithByteLimit,
  resolveShareOrigin,
} from "@/lib/http/request";
import { hashVisitorIp } from "@/lib/intake";
import {
  ReportValidationError,
  createReportSnapshot,
  getReportSnapshot,
  isValidReportId,
  type ReportSnapshot,
} from "@/lib/reports";

export const dynamic = "force-dynamic";

export const MAX_LEAD_BODY_BYTES = 32_768;
export const LEADS_RATE_LIMIT_MAX_REQUESTS = 5;
export const LEADS_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export type LeadsErrorCode =
  | "INVALID_CONTENT_TYPE"
  | "INVALID_REQUEST"
  | "INVALID_LEAD_INPUT"
  | "INVALID_REPORT_ID"
  | "INVALID_WORKLOAD"
  | "REPORT_NOT_FOUND"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "DATABASE_UNAVAILABLE";

interface LeadsFailureBody {
  ok: false;
  code: LeadsErrorCode;
  message: string;
  retryAfterSeconds?: number;
}

const ERROR_STATUS_MAP: Record<LeadsErrorCode, number> = {
  INVALID_CONTENT_TYPE: 400,
  INVALID_REQUEST: 400,
  INVALID_LEAD_INPUT: 400,
  INVALID_REPORT_ID: 400,
  INVALID_WORKLOAD: 400,
  REPORT_NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  DATABASE_UNAVAILABLE: 503,
};

const leadRequestSchema = z
  .object({
    email: z
      .string({ error: "Enter a valid email address." })
      .trim()
      .min(1, "Enter a valid email address.")
      .max(254, "Email must be 254 characters or fewer.")
      .transform((value) => value.toLowerCase())
      .pipe(z.email("Enter a valid email address.")),
    name: z
      .string()
      .trim()
      .max(100, "Name must be 100 characters or fewer.")
      .optional(),
    company: z
      .string()
      .trim()
      .max(120, "Company must be 120 characters or fewer.")
      .optional(),
    website: z.string().trim().max(200).optional(),
    reportId: z.string().trim().optional(),
    workload: z.unknown().optional(),
  })
  .strip();

function jsonError(body: LeadsFailureBody): Response {
  const headers: Record<string, string> = {
    "cache-control": "no-store",
  };
  if (body.retryAfterSeconds !== undefined) {
    headers["retry-after"] = String(body.retryAfterSeconds);
  }
  return Response.json(body, {
    status: ERROR_STATUS_MAP[body.code],
    headers,
  });
}

function hasHoneypotValue(body: unknown): boolean {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return false;
  }
  const website = (body as Record<string, unknown>).website;
  return typeof website === "string" && website.trim().length > 0;
}

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return jsonError({
      ok: false,
      code: "INVALID_CONTENT_TYPE",
      message: "Content-Type must be application/json.",
    });
  }

  const bodyResult = await readJsonBodyWithByteLimit(
    request,
    MAX_LEAD_BODY_BYTES,
  );
  if (!bodyResult.ok) {
    if (bodyResult.reason === "too_large") {
      return jsonError({
        ok: false,
        code: "PAYLOAD_TOO_LARGE",
        message: "Request body exceeds the 32 KB limit.",
      });
    }
    return jsonError({
      ok: false,
      code: "INVALID_REQUEST",
      message: "Request body must be valid JSON.",
    });
  }

  if (hasHoneypotValue(bodyResult.body)) {
    return Response.json(
      {
        ok: true,
        reportId: null,
        shareUrl: null,
        emailSent: false,
        emailStatus: "skipped",
        message: "Your request has been received.",
      },
      {
        status: 200,
        headers: { "cache-control": "no-store" },
      },
    );
  }

  if (!hasDatabaseUrl()) {
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Lead capture storage is not configured on this server.",
    });
  }

  let shareOrigin: string;
  try {
    shareOrigin = resolveShareOrigin(request.url);
  } catch {
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Shareable report links are not configured on this server.",
    });
  }

  const parsed = leadRequestSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return jsonError({
      ok: false,
      code: "INVALID_LEAD_INPUT",
      message: firstIssue?.message ?? "Please check your contact details.",
    });
  }

  const { email } = parsed.data;
  const name = parsed.data.name && parsed.data.name.length > 0 ? parsed.data.name : null;
  const company =
    parsed.data.company && parsed.data.company.length > 0
      ? parsed.data.company
      : null;
  const reportId =
    parsed.data.reportId && parsed.data.reportId.length > 0
      ? parsed.data.reportId
      : undefined;
  const hasWorkload = parsed.data.workload !== undefined;

  if (!reportId && !hasWorkload) {
    return jsonError({
      ok: false,
      code: "INVALID_LEAD_INPUT",
      message: "Provide either a saved reportId or a valid workload.",
    });
  }

  if (reportId && !isValidReportId(reportId)) {
    return jsonError({
      ok: false,
      code: "INVALID_REPORT_ID",
      message: "The referenced reportId is not valid.",
    });
  }

  const sql = getSql();
  const ipHash = hashVisitorIp(
    extractClientIp(request),
    process.env.IP_HASH_SECRET,
  );

  try {
    const rateLimit = await checkAndConsumeApiRateLimit(sql, {
      scope: "leads",
      ipHash,
      nowMs: Date.now(),
      windowMs: LEADS_RATE_LIMIT_WINDOW_MS,
      maxRequests: LEADS_RATE_LIMIT_MAX_REQUESTS,
    });

    if (!rateLimit.allowed) {
      return jsonError({
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
        message:
          "Hourly report submission limit reached for your IP. Please try again later.",
      });
    }
  } catch {
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Lead capture storage is temporarily unavailable.",
    });
  }

  let snapshot: ReportSnapshot | null;
  try {
    if (reportId) {
      snapshot = await getReportSnapshot(reportId, sql);
      if (!snapshot) {
        return jsonError({
          ok: false,
          code: "REPORT_NOT_FOUND",
          message: "Referenced report snapshot was not found.",
        });
      }
    } else {
      snapshot = await createReportSnapshot({
        workload: parsed.data.workload,
        sql,
      });
    }
  } catch (error) {
    if (error instanceof ReportValidationError) {
      return jsonError({
        ok: false,
        code: "INVALID_WORKLOAD",
        message: error.message,
      });
    }
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Could not resolve your report snapshot. Please try again.",
    });
  }

  const shareUrl = `${shareOrigin}/r/${encodeURIComponent(snapshot.id)}`;
  const savingsBand = snapshot.result.ctaTier;
  const monthlySavingsUsd = Number(snapshot.result.totalSavings.toFixed(2));

  const builtEmail = buildReportEmail({
    result: snapshot.result,
    shareUrl,
    pricingCheckedAt: snapshot.pricingCheckedAt,
    name,
    company,
  });

  const emailResult = await sendReportEmail({
    to: email,
    subject: builtEmail.subject,
    html: builtEmail.html,
    text: builtEmail.text,
  });

  const leadId = randomBytes(16).toString("base64url");
  try {
    await sql`
      INSERT INTO leads (
        id,
        report_id,
        email,
        name,
        company,
        savings_band,
        monthly_savings_usd,
        email_status
      )
      VALUES (
        ${leadId},
        ${snapshot.id},
        ${email},
        ${name},
        ${company},
        ${savingsBand},
        ${monthlySavingsUsd},
        ${emailResult.status}
      )
    `;
  } catch {
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Could not save your lead details. Please try again.",
    });
  }

  const message = emailResult.sent
    ? `Report saved and emailed to ${email}. Your permanent shareable link is ready below.`
    : "Your report snapshot is saved and your permanent shareable link is ready below. Automated email delivery is currently unavailable, so you can copy the link directly.";

  return Response.json(
    {
      ok: true,
      reportId: snapshot.id,
      shareUrl,
      emailSent: emailResult.sent,
      emailStatus: emailResult.status,
      message,
    },
    {
      status: 201,
      headers: {
        "cache-control": "no-store",
      },
    },
  );
}
