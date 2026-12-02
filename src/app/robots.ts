import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const site = publicEnv.siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // หน้าในแอป ลิงก์เอกสารของลูกค้า และ API ไม่ให้ search engine เก็บ
      disallow: ["/dashboard", "/documents", "/customers", "/settings", "/reports", "/onboarding", "/p/", "/api/", "/auth/"],
    },
    sitemap: `${site}/sitemap.xml`,
  };
}
