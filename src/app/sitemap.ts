import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { listPublicStores } from "@/lib/store/public-data";

const PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/login", priority: 0.6 },
  { path: "/about", priority: 0.5 },
  { path: "/contact", priority: 0.4 },
  { path: "/refund", priority: 0.3 },
  { path: "/privacy", priority: 0.3 },
  { path: "/terms", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = publicEnv.siteUrl();
  const pages: MetadataRoute.Sitemap = PAGES.map((p) => ({
    url: `${site}${p.path === "/" ? "" : p.path}`,
    changeFrequency: "monthly",
    priority: p.priority,
  }));
  // หน้าร้านที่เผยแพร่แล้ว
  const stores = await listPublicStores();
  return [
    ...pages,
    ...stores.map((s) => ({ url: `${site}/@${s.username}`, lastModified: s.updatedAt, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
