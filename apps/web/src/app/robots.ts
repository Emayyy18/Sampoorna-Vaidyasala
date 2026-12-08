import type { MetadataRoute } from "next";
import { CLINIC_CONFIG } from "@/config/clinic";

export default function robots(): MetadataRoute.Robots {
  const base = CLINIC_CONFIG.siteUrl.replace(/\/$/, "");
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
