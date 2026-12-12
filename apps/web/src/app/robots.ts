import type { MetadataRoute } from "next";
import { CLINIC_CONFIG } from "@/config/clinic";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || CLINIC_CONFIG.siteUrl).replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/en/portal", "/ta/portal", "/en/admin", "/ta/admin"]
      }
    ],
    sitemap: `${base}/sitemap.xml`
  };
}
