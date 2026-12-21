const LOOPBACK_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
]);

export class ShareUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShareUrlError";
  }
}

function parseHttpOrigin(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (!parsed.hostname || parsed.origin === "null") {
      return null;
    }
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function parseTrustedHostEnv(rawHostOrUrl: string): string | null {
  const trimmed = rawHostOrUrl.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  return parseHttpOrigin(candidate);
}

/**
 * Resolves a canonical `http:`/`https:` origin for shareable `/r/[id]` URLs.
 * Prefers `NEXT_PUBLIC_APP_URL`, then trusted Vercel deployment host env vars,
 * and fails closed in production if falling back to a non-loopback request URL
 * so spoofed `Host` / `X-Forwarded-Host` headers cannot inject phishing domains.
 */
export function resolveShareOrigin(
  requestUrl: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const configuredAppUrl = env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredAppUrl) {
    const origin = parseHttpOrigin(configuredAppUrl);
    if (!origin) {
      throw new ShareUrlError(
        "NEXT_PUBLIC_APP_URL must be a valid http(s) origin.",
      );
    }
    return origin;
  }

  const vercelHost =
    env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || env.VERCEL_URL?.trim();
  if (vercelHost) {
    const origin = parseTrustedHostEnv(vercelHost);
    if (origin) {
      return origin;
    }
  }

  const requestOrigin = parseHttpOrigin(requestUrl);
  if (!requestOrigin) {
    throw new ShareUrlError("Request URL does not have a valid http(s) origin.");
  }

  const hostname = new URL(requestOrigin).hostname.toLowerCase();
  if (env.NODE_ENV === "production" && !LOOPBACK_HOSTNAMES.has(hostname)) {
    throw new ShareUrlError(
      "NEXT_PUBLIC_APP_URL must be configured in production to generate shareable report links.",
    );
  }

  return requestOrigin;
}

/**
 * Safely resolves a `URL` for Next.js `metadataBase` without throwing during
 * builds or CI when `NEXT_PUBLIC_APP_URL` is unset or invalid.
 */
export function resolveMetadataBase(
  env: Record<string, string | undefined> = process.env,
): URL {
  const configuredAppUrl = env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredAppUrl) {
    const origin = parseHttpOrigin(configuredAppUrl);
    if (origin) {
      return new URL(origin);
    }
  }

  const vercelHost =
    env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || env.VERCEL_URL?.trim();
  if (vercelHost) {
    const origin = parseTrustedHostEnv(vercelHost);
    if (origin) {
      return new URL(origin);
    }
  }

  return new URL("http://localhost:3000");
}

export function buildShareUrl(
  id: string,
  requestUrl: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const origin = resolveShareOrigin(requestUrl, env);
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
