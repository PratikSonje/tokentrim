import type { MetadataRoute } from "next";
import { PRICING_CHECKED_DATE } from "@/data/models";
import { resolveMetadataBase } from "@/lib/http/request";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = resolveMetadataBase();
  return [
    {
      url: new URL("/", baseUrl).toString(),
      lastModified: PRICING_CHECKED_DATE,
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
