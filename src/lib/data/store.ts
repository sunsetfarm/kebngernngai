import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ColorScheme, StoreThemeId } from "@/config/store-themes";

export interface MyStore {
  id: string;
  business_id: string;
  username: string;
  username_changes: number;
  display_name: string;
  bio: string | null;
  avatar_path: string | null;
  cover_path: string | null;
  social_links: unknown;
  theme: StoreThemeId;
  primary_color: string | null;
  color_scheme: ColorScheme;
  is_published: boolean;
  brand_badge_hidden: boolean;
  suspended_at: string | null;
}

export interface MyBlock {
  id: string;
  type: string;
  position: number;
  config: Record<string, unknown>;
  is_visible: boolean;
}

const STORE_COLUMNS =
  "id, business_id, username, username_changes, display_name, bio, avatar_path, cover_path, social_links, theme, primary_color, color_scheme, is_published, brand_badge_hidden, suspended_at";

/** ร้านของธุรกิจที่ login อยู่ (อ่านผ่าน RLS) */
export async function getMyStore(): Promise<MyStore | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("stores").select(STORE_COLUMNS).maybeSingle();
  return (data as MyStore | null) ?? null;
}

export async function listMyBlocks(storeId: string): Promise<MyBlock[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("store_blocks")
    .select("id, type, position, config, is_visible")
    .eq("store_id", storeId)
    .order("position")
    .order("created_at");
  return (data as MyBlock[] | null) ?? [];
}

export async function getMyBlock(id: string): Promise<MyBlock | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("store_blocks").select("id, type, position, config, is_visible").eq("id", id).maybeSingle();
  return (data as MyBlock | null) ?? null;
}
