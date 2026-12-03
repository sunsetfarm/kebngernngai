import { z } from "zod";
import { isWebUrl, normalizeUrlInput } from "./blocks";

export const SOCIAL_PLATFORMS = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  line: "LINE",
  youtube: "YouTube",
  x: "X",
  shopee: "Shopee",
  lazada: "Lazada",
  website: "เว็บไซต์",
} as const;
export type SocialPlatform = keyof typeof SOCIAL_PLATFORMS;
export const SOCIAL_PLATFORM_IDS = Object.keys(SOCIAL_PLATFORMS) as SocialPlatform[];
export const MAX_SOCIAL_LINKS = 8;

export interface SocialLink {
  platform: SocialPlatform;
  url: string;
}

export const socialLinkSchema = z.object({
  platform: z.enum(SOCIAL_PLATFORM_IDS as [SocialPlatform, ...SocialPlatform[]]),
  url: z.string().max(500).refine(isWebUrl),
});

/** อ่าน social_links จากฐานข้อมูลอย่างปลอดภัย (ข้ามรายการที่ไม่ถูกต้อง) */
export function parseSocialLinks(raw: unknown): SocialLink[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const r = socialLinkSchema.safeParse(x);
    return r.success ? [r.data] : [];
  }).slice(0, MAX_SOCIAL_LINKS);
}

/** อ่านลิงก์โซเชียลจากฟอร์ม: ช่อง social_<platform> ช่องละลิงก์ */
export function socialLinksFromForm(get: (key: string) => string): { links: SocialLink[]; errors: Record<string, string> } {
  const links: SocialLink[] = [];
  const errors: Record<string, string> = {};
  for (const platform of SOCIAL_PLATFORM_IDS) {
    const raw = get(`social_${platform}`).trim();
    if (!raw) continue;
    const url = normalizeUrlInput(raw);
    if (!isWebUrl(url) || url.length > 500) errors[`social_${platform}`] = "ลิงก์ไม่ถูกต้อง";
    else links.push({ platform, url });
  }
  return { links, errors };
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** สีตัวอักษรที่อ่านออกบนพื้นสีที่กำหนด (เลือกขาวหรือดำตาม contrast ratio ที่มากกว่า) */
export function readableTextOn(hex: string): "#ffffff" | "#111111" {
  const c = luminance(hex);
  const white = 1.05 / (c + 0.05);
  const black = (c + 0.05) / (luminance("#111111") + 0.05);
  return white >= black ? "#ffffff" : "#111111";
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
