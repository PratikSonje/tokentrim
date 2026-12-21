import type { Metadata } from "next";
import { resolveMetadataBase } from "@/lib/http/request";
import "./globals.css";

const APP_TITLE = "TokenTrim by Meterline — LLM Cost Optimizer";
const APP_DESCRIPTION =
  "Deterministic LLM cost audit across model downgrades, routing, prompt caching, batch pricing, and committed capacity.";

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: APP_TITLE,
  description: APP_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    type: "website",
    siteName: "TokenTrim",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: APP_TITLE,
    description: APP_DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-50 antialiased">
        {children}
      </body>
    </html>
  );
}
