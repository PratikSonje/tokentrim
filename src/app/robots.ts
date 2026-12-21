import type { MetadataRoute } from "next";
import { resolveMetadataBase } from "@/lib/http/request";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolveMetadataBase();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/r/", "/api/"],
    },
    sitemap: new URL("/sitemap.xml", baseUrl).toString(),
  };
}
