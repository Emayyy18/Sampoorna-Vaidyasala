import type { MetadataRoute } from "next";
import { CLINIC_CONFIG } from "@/config/clinic";
import { FALLBACK_TREATMENTS } from "@/lib/clinic-data";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || CLINIC_CONFIG.siteUrl).replace(/\/$/, "");
  const staticPaths = ["", "/treatments", "/doctors", "/book", "/about", "/contact", "/privacy", "/terms"];
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of ["en", "ta"]) {
    for (const p of staticPaths) {
      entries.push({
        url: `${base}/${locale}${p}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: p === "" ? 1.0 : 0.8
      });
    }
    for (const t of FALLBACK_TREATMENTS) {
      entries.push({
        url: `${base}/${locale}/treatments/${t.slug}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.7
      });
    }
  }
  return entries;
}
