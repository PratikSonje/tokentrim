# Use Next.js App Router with TypeScript, Tailwind CSS, Vitest, and Vercel

We will build **TokenTrim** with Next.js (App Router, TypeScript), Tailwind CSS, Vitest, and ESLint using `npm`, deployed on Vercel.

## Considered Options

- **Next.js (App Router) on Vercel**: Provides built-in `next/og` (`ImageResponse`) for dynamic shareable Open Graph images on `/r/[id]`, Server Components to minimize client JavaScript for Mobile Lighthouse (`≥ 85`), and native Route Handlers for the server-side intake LLM and lead persistence.
- **SvelteKit / Astro on Cloudflare Pages**: Lightweight client output, but adds friction to `ImageResponse`-style OG rendering and requires Workers-specific database/runtime adapters.
- **Next.js + full shadcn/ui component suite**: Helpful for complex enterprise UIs, but adds unnecessary client bundle weight for a focused calculator; we will rely on Tailwind CSS and add minimal headless primitives only where accessibility requires them.

## Consequences

- Server-side endpoints run in serverless functions, so rate limits and the `$5/day` LLM spend cap cannot rely on process-local memory and must be backed by persistent storage.
