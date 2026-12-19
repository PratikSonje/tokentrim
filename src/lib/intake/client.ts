import type { DraftWorkloadLine } from "@/lib/workload-schema";
import {
  INTAKE_MAX_INPUT_CHARS,
  type ExtractedWorkloadLine,
  type InferableWorkloadField,
  type IntakeFailureResult,
  type IntakeResult,
} from "./types";

export const SAMPLE_INTAKE_DESCRIPTION =
  "We run a customer support assistant on GPT-6.3 Astra handling ~40,000 chats a month with a long repeated system prompt (~1,800 input tokens, 350 output tokens), a nightly batch job tagging 200,000 support tickets using Claude Opus 5.5, and an autonomous PR-fixing coding agent (~12,000 runs/mo) on Claude Fable 5.2 that must stay frontier.";

export type ParsedIntakeClientResult =
  | {
      ok: true;
      model: string;
      draftLines: DraftWorkloadLine[];
      inferredByLineId: Record<string, InferableWorkloadField[]>;
      inferredCount: number;
    }
  | {
      ok: false;
      status: number | null;
      code: IntakeFailureResult["code"] | "NETWORK_ERROR";
      message: string;
      retryAfterSeconds?: number;
    };

export function extractedLinesToDraftLines(
  lines: readonly ExtractedWorkloadLine[],
): {
  draftLines: DraftWorkloadLine[];
  inferredByLineId: Record<string, InferableWorkloadField[]>;
  inferredCount: number;
} {
  const inferredByLineId: Record<string, InferableWorkloadField[]> = {};
  let inferredCount = 0;

  const draftLines: DraftWorkloadLine[] = lines.map((line) => {
    const inferred = [...line.inferredFields];
    inferredByLineId[line.id] = inferred;
    inferredCount += inferred.length;

    return {
      id: line.id,
      label: line.label ?? "",
      modelId: line.modelId,
      requestsPerMonth: String(line.requestsPerMonth),
      avgInputTokens: String(line.avgInputTokens),
      avgOutputTokens: String(line.avgOutputTokens),
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: String(line.repeatedPrefixShare),
      deferrableShare: String(line.deferrableShare),
    };
  });

  return { draftLines, inferredByLineId, inferredCount };
}

function parseRetryAfterSeconds(
  headerValue: string | null,
  bodySeconds?: number,
): number | undefined {
  if (headerValue) {
    const parsed = Number(headerValue.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.ceil(parsed);
    }
  }
  if (typeof bodySeconds === "number" && Number.isFinite(bodySeconds) && bodySeconds > 0) {
    return Math.ceil(bodySeconds);
  }
  return undefined;
}

function formatRetryWait(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} second${seconds === 1 ? "" : "s"}`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

function defaultFallbackMessage(status: number): string {
  switch (status) {
    case 400:
      return `Please keep your description within ${INTAKE_MAX_INPUT_CHARS.toLocaleString("en-US")} characters, or fill in the manual workload form below.`;
    case 422:
      return "We could not safely map that description to verified models. Your draft lines below are unchanged—please review or edit them manually.";
    case 429:
      return "AI intake is temporarily rate-limited or at its daily cap. Your draft lines below are untouched—please use the manual workload form below.";
    case 504:
      return "AI intake timed out before responding. Your draft lines below are untouched—please use the manual workload form below.";
    case 502:
    case 503:
    default:
      return "AI intake is currently unavailable. Your draft lines below are untouched—please use the manual workload form below.";
  }
}

export function parseIntakeHttpResponse(
  status: number,
  body: unknown,
  retryAfterHeader: string | null,
): ParsedIntakeClientResult {
  if (status === 200 && body && typeof body === "object") {
    const candidate = body as Partial<IntakeResult>;
    if (candidate.ok === true && Array.isArray(candidate.lines)) {
      if (candidate.lines.length === 0) {
        return {
          ok: false,
          status,
          code: "INVALID_AI_OUTPUT",
          message:
            "No valid workload lines were extracted from that description. Your draft lines below are untouched—please use the manual workload form below.",
        };
      }
      const mapped = extractedLinesToDraftLines(candidate.lines);
      if (mapped.draftLines.length > 0) {
        return {
          ok: true,
          model: candidate.model ?? "gemini-3.5-flash-lite",
          ...mapped,
        };
      }
    }
  }

  const failureBody =
    body && typeof body === "object"
      ? (body as Partial<IntakeFailureResult>)
      : undefined;

  const retryAfterSeconds = parseRetryAfterSeconds(
    retryAfterHeader,
    failureBody?.retryAfterSeconds,
  );

  let message =
    typeof failureBody?.message === "string" && failureBody.message.trim().length > 0
      ? failureBody.message.trim()
      : defaultFallbackMessage(status);

  if (!/manual/i.test(message)) {
    message = `${message} Please use the manual workload form below.`;
  }

  if (status === 429 && retryAfterSeconds !== undefined) {
    message = `${message} You can retry AI parsing in about ${formatRetryWait(retryAfterSeconds)}.`;
  }

  return {
    ok: false,
    status,
    code: failureBody?.code ?? "UPSTREAM_ERROR",
    message,
    retryAfterSeconds,
  };
}

export async function submitPlainEnglishIntake(
  text: string,
  fetchFn: typeof fetch = fetch,
): Promise<ParsedIntakeClientResult> {
  try {
    const response = await fetchFn("/api/intake", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ text }),
    });

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    return parseIntakeHttpResponse(
      response.status,
      body,
      response.headers.get("retry-after"),
    );
  } catch {
    return {
      ok: false,
      status: null,
      code: "NETWORK_ERROR",
      message:
        "Could not reach the AI intake endpoint. Your draft lines below are untouched—please enter or edit your workload manually.",
    };
  }
}
