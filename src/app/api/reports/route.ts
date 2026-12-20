import { checkAndConsumeApiRateLimit, getSql, hasDatabaseUrl } from "@/lib/db";
import { extractClientIp, readJsonBodyWithByteLimit } from "@/lib/http/request";
import { hashVisitorIp } from "@/lib/intake";
import { createReportSnapshot, ReportValidationError } from "@/lib/reports";

export const dynamic = "force-dynamic";

export const MAX_REPORT_BODY_BYTES = 32_768;
export const REPORTS_RATE_LIMIT_MAX_REQUESTS = 20;
export const REPORTS_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export type ReportsErrorCode =
  | "INVALID_CONTENT_TYPE"
  | "INVALID_REQUEST"
  | "INVALID_WORKLOAD"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "DATABASE_UNAVAILABLE";

interface ReportsFailureBody {
  ok: false;
  code: ReportsErrorCode;
  message: string;
  retryAfterSeconds?: number;
}

const ERROR_STATUS_MAP: Record<ReportsErrorCode, number> = {
  INVALID_CONTENT_TYPE: 400,
  INVALID_REQUEST: 400,
  INVALID_WORKLOAD: 400,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  DATABASE_UNAVAILABLE: 503,
};

function jsonError(body: ReportsFailureBody): Response {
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

function buildShareUrl(id: string, requestUrl: string): string {
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  let origin: string;

  if (configuredAppUrl) {
    try {
      origin = new URL(configuredAppUrl).origin;
    } catch {
      origin = new URL(requestUrl).origin;
    }
  } else {
    origin = new URL(requestUrl).origin;
  }

  return `${origin}/r/${encodeURIComponent(id)}`;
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
    MAX_REPORT_BODY_BYTES,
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

  if (!hasDatabaseUrl()) {
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Report persistence is not configured on this server.",
    });
  }

  const sql = getSql();
  const ipHash = hashVisitorIp(
    extractClientIp(request),
    process.env.IP_HASH_SECRET,
  );

  try {
    const rateLimit = await checkAndConsumeApiRateLimit(sql, {
      scope: "reports",
      ipHash,
      nowMs: Date.now(),
      windowMs: REPORTS_RATE_LIMIT_WINDOW_MS,
      maxRequests: REPORTS_RATE_LIMIT_MAX_REQUESTS,
    });

    if (!rateLimit.allowed) {
      return jsonError({
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
        message:
          "Hourly shareable report limit reached for your IP. Please try again later.",
      });
    }
  } catch {
    return jsonError({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Report storage is temporarily unavailable.",
    });
  }

  const body = bodyResult.body;
  const candidateWorkload =
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    "workload" in body
      ? (body as Record<string, unknown>).workload
      : body;

  try {
    const snapshot = await createReportSnapshot({
      workload: candidateWorkload,
      sql,
    });

    return Response.json(
      {
        ok: true,
        id: snapshot.id,
        shareUrl: buildShareUrl(snapshot.id, request.url),
      },
      {
        status: 201,
        headers: {
          "cache-control": "no-store",
        },
      },
    );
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
      message: "Failed to save report snapshot. Please try again.",
    });
  }
}
