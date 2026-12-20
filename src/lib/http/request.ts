export function buildShareUrl(id: string, requestUrl: string): string {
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

export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstHop = forwardedFor.split(",")[0]?.trim();
    if (firstHop) return firstHop;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export type JsonBodyReadResult =
  | { ok: true; body: unknown }
  | { ok: false; reason: "too_large" | "invalid_json" };

export async function readJsonBodyWithByteLimit(
  request: Request,
  maxBytes: number,
): Promise<JsonBodyReadResult> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, reason: "too_large" };
    }
  }

  let rawText: string;
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, reason: "too_large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, reason: "invalid_json" };
    }

    rawText = Buffer.concat(chunks).toString("utf8");
  } else {
    try {
      rawText = await request.text();
    } catch {
      return { ok: false, reason: "invalid_json" };
    }

    if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
      return { ok: false, reason: "too_large" };
    }
  }

  try {
    return { ok: true, body: JSON.parse(rawText) };
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
}
