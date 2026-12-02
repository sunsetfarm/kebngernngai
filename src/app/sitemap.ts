import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

const PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/login", priority: 0.6 },
  { path: "/about", priority: 0.5 },
  { path: "/contact", priority: 0.4 },
  { path: "/refund", priority: 0.3 },
  { path: "/privacy", priority: 0.3 },
  { path: "/terms", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const site = publicEnv.siteUrl();
  return PAGES.map((p) => ({ url: `${site}${p.path === "/" ? "" : p.path}`, changeFrequency: "monthly", priority: p.priority }));
}
