import {
  processWorkloadIntake,
  type IntakeErrorCode,
  type IntakeResult,
} from "@/lib/intake";
import { createGeminiIntakeClient } from "@/lib/intake/gemini-client";

export const dynamic = "force-dynamic";

const ERROR_STATUS_MAP: Record<IntakeErrorCode, number> = {
  INVALID_REQUEST: 400,
  INPUT_TOO_LONG: 400,
  INVALID_AI_OUTPUT: 422,
  RATE_LIMITED: 429,
  DAILY_CAP_REACHED: 429,
  UPSTREAM_ERROR: 502,
  AI_DISABLED: 503,
  AI_UNCONFIGURED: 503,
  UPSTREAM_TIMEOUT: 504,
};

function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstHop = forwardedFor.split(",")[0]?.trim();
    if (firstHop) return firstHop;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function toJsonResponse(result: IntakeResult): Response {
  const headers: Record<string, string> = {
    "cache-control": "no-store",
  };

  if (result.ok) {
    return Response.json(result, { status: 200, headers });
  }

  if (result.retryAfterSeconds !== undefined) {
    headers["retry-after"] = String(result.retryAfterSeconds);
  }

  return Response.json(result, {
    status: ERROR_STATUS_MAP[result.code],
    headers,
  });
}

const MAX_RAW_BODY_BYTES = 16_384;

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_RAW_BODY_BYTES) {
      return toJsonResponse({
        ok: false,
        fallbackToManual: true,
        code: "INPUT_TOO_LONG",
        message: "Request payload exceeds the maximum allowed size. Please use the manual workload form below.",
      });
    }
    body = JSON.parse(rawBody);
  } catch {
    return toJsonResponse({
      ok: false,
      fallbackToManual: true,
      code: "INVALID_REQUEST",
      message: "Request body must be valid JSON. Please use the manual workload form below.",
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const result = await processWorkloadIntake(
    {
      body,
      clientIp: extractClientIp(request),
    },
    {
      geminiClient: createGeminiIntakeClient(apiKey),
    },
  );

  return toJsonResponse(result);
}
