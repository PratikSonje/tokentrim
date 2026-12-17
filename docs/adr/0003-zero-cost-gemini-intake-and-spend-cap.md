# Zero-Cost Gemini Intake with Postgres Atomic Spend Cap and Rate Limiting

Plain-English intake uses the Google Gemini API Free Tier (`gemini-3.5-flash-lite` via Google AI Studio, which has no announced shutdown date—unlike `gemini-3.1-flash-lite`, scheduled for shutdown on May 7, 2027) with structured JSON output, strict Zod validation, a `2,000`-character input limit, and a tight output/thinking cap—backed by Neon Postgres for both an atomic `$5.00/day` shadow spend cap (`5_000_000` microdollars + global daily request cap) and hashed-IP rate limiting, keeping total infrastructure at `$0/month` with zero credit card required.

## Considered Options

- **OpenAI `gpt-4o-mini` + Upstash Redis**: Reliable structured JSON and fast rate limiting, but lacks a permanent free text-generation tier and introduces an extra vendor dependency.
- **Process-local in-memory spend counter**: Insufficient on Vercel serverless functions because counters reset across cold starts and concurrent instances.
- **Supabase Free Postgres**: Risk of project pause after 1 week of inactivity; Neon Free Postgres avoids auto-pausing on active/low-traffic review windows.

## Consequences

- Every intake request pre-initializes the UTC `YYYY-MM-DD` row (`INSERT ... ON CONFLICT DO NOTHING`), atomically reserves worst-case shadow microdollars and 1 global request slot before calling Gemini, and reconciles actual token usage post-call.
- Because the free-tier Gemini API may use unpaid prompts to improve Google's products, the UI displays a clear privacy notice beneath the intake box ("Do not paste confidential info or PII"), and any cap, rate-limit, timeout, or schema failure falls back gracefully to the manual form.
