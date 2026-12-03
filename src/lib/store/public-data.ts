import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { parseBlock, type ParsedBlock } from "./blocks";
import { parseSocialLinks, type SocialLink } from "./profile";
import { normalizeUsername, usernameError } from "./username";

export interface PublicStore {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  socialLinks: SocialLink[];
  theme: string;
  primaryColor: string | null;
  colorScheme: "auto" | "light" | "dark";
  /** ซ่อนป้ายแบรนด์จริงเมื่อเจ้าของตั้งไว้และยังเป็น Pro */
  hideBadge: boolean;
  isPro: boolean;
  blocks: ParsedBlock[];
  updatedAt: string;
}

export const storeCacheTag = (username: string) => `store:${username}`;

/** URL สาธารณะของรูปใน bucket store-media */
export function storeMediaUrl(path: string | null): string | null {
  if (!path) return null;
  return `${publicEnv.supabaseUrl()}/storage/v1/object/public/store-media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * client แบบไม่มี cookie ใช้สิทธิ์ anon อ่านผ่าน get_public_store เท่านั้น
 * fetch แบบ no-store: ให้ "use cache" ของฟังก์ชันเป็นตัว cache ชั้นเดียว
 * (ไม่งั้น Next.js จะเก็บผล fetch ไว้ใน build cache ข้าม deploy และได้ข้อมูลเก่า)
 */
function anonClient() {
  return createClient(publicEnv.supabaseUrl(), publicEnv.supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

/**
 * อ่านหน้าร้านสาธารณะ (cache ไว้และล้างทันทีเมื่อเจ้าของแก้ร้านผ่าน updateTag)
 * ร้านที่ไม่พบ/ยังไม่เผยแพร่ cache สั้นๆ เพื่อให้เผยแพร่แล้วเห็นเร็ว
 */
export async function getPublicStore(rawUsername: string): Promise<PublicStore | null> {
  "use cache";
  const username = normalizeUsername(decodeURIComponent(rawUsername));
  cacheTag(storeCacheTag(username));
  if (usernameError(username)) {
    cacheLife("hours");
    return null;
  }
  let data: unknown = null;
  try {
    const res = await anonClient().rpc("get_public_store", { p_username: username });
    if (res.error) throw res.error;
    data = res.data;
  } catch (err) {
    console.error("get_public_store failed", err);
    // ใช้ "minutes" ไม่ใช่ "seconds": cache ที่สั้นกว่านั้นทำให้ build ล้มเมื่อฐานข้อมูลยังไม่มี function นี้
    cacheLife("minutes");
    return null;
  }
  if (!data) {
    cacheLife("minutes");
    return null;
  }
  // แพ็กเกจหมดอายุมีผลกับธีม/ป้าย จึงไม่ cache นานเกินหนึ่งชั่วโมง
  cacheLife("hours");
  const s = data as Record<string, unknown>;
  const isPro = s.is_pro === true;
  return {
    username: String(s.username),
    displayName: String(s.display_name),
    bio: (s.bio as string | null) ?? null,
    avatarUrl: storeMediaUrl((s.avatar_path as string | null) ?? null),
    coverUrl: storeMediaUrl((s.cover_path as string | null) ?? null),
    socialLinks: parseSocialLinks(s.social_links),
    theme: String(s.theme),
    primaryColor: typeof s.primary_color === "string" ? s.primary_color : null,
    colorScheme: s.color_scheme === "light" || s.color_scheme === "dark" ? s.color_scheme : "auto",
    hideBadge: s.brand_badge_hidden === true && isPro,
    isPro,
    blocks: (Array.isArray(s.blocks) ? s.blocks : []).flatMap((b) => {
      const p = parseBlock(b as { id: string; type: string; config: unknown });
      return p ? [p] : [];
    }),
    updatedAt: String(s.updated_at),
  };
}

/** รายชื่อร้านสำหรับ sitemap */
export async function listPublicStores(): Promise<{ username: string; updatedAt: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("stores:sitemap");
  try {
    const { data, error } = await anonClient().rpc("list_public_store_usernames");
    if (error) throw error;
    return ((data ?? []) as { username: string; updated_at: string }[]).map((r) => ({ username: r.username, updatedAt: r.updated_at }));
  } catch (err) {
    console.error("list_public_store_usernames failed", err);
    return [];
  }
}
