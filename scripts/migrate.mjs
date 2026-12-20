import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function splitSqlStatements(sqlText) {
  const withoutComments = sqlText
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  return withoutComments
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

async function main() {
  const rootDir = process.cwd();
  loadEnvFile(path.join(rootDir, ".env.local"));
  loadEnvFile(path.join(rootDir, ".env"));

  const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim() || "";

  if (!connectionString) {
    console.error(
      "Migration aborted: DIRECT_URL or DATABASE_URL must be set in the environment or .env.local.",
    );
    process.exit(1);
  }

  const schemaPath = path.join(rootDir, "db", "schema.sql");
  const schemaSql = readFileSync(schemaPath, "utf8");
  const statements = splitSqlStatements(schemaSql);

  if (statements.length === 0) {
    console.error("Migration aborted: db/schema.sql contains no SQL statements.");
    process.exit(1);
  }

  const sql = neon(connectionString);

  for (const statement of statements) {
    await sql.query(statement);
  }

  const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name ASC
  `;

  console.log(
    `Applied ${statements.length} schema statements. Public tables (${tables.length}): ${tables
      .map((row) => String(row.table_name))
      .join(", ")}`,
  );
}

main().catch((error) => {
  const safeMessage = error instanceof Error ? error.message : "Unknown migration error";
  console.error(`Migration failed: ${safeMessage}`);
  process.exit(1);
});
