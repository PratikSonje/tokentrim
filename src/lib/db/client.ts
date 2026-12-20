import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

export type SqlRow = Record<string, unknown>;

/**
 * Minimal tagged-template SQL executor compatible with `@neondatabase/serverless`'s `neon()`
 * and easy to mock in unit tests without needing a live Postgres connection.
 */
export type SqlExecutor = (
  strings: TemplateStringsArray,
  ...params: unknown[]
) => Promise<SqlRow[]>;

let cachedUrl: string | null = null;
let cachedSql: NeonQueryFunction<false, false> | null = null;

export function hasDatabaseUrl(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(env.DATABASE_URL && env.DATABASE_URL.trim().length > 0);
}

/**
 * Lazily returns a Neon serverless HTTP SQL client using `process.env.DATABASE_URL`.
 * Safe to import during `next build` and unit tests when `DATABASE_URL` is unset.
 */
export function getSql(): NeonQueryFunction<false, false> {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (databaseUrl.length === 0) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (!cachedSql || cachedUrl !== databaseUrl) {
    cachedSql = neon(databaseUrl);
    cachedUrl = databaseUrl;
  }

  return cachedSql;
}
