import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** IP ของผู้เรียก เก็บเป็น hash เท่านั้น (ไม่เก็บ IP จริง) */
export async function clientKey(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`kgn:${ip}`).digest("hex").slice(0, 32);
}

/** คืน true ถ้ายังไม่เกินโควตา (ถ้าระบบ rate limit ล่ม จะปล่อยผ่านเพื่อไม่ให้ลูกค้าจ่ายเงินไม่ได้) */
export async function rateLimit(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const key = `${bucket}:${await clientKey()}`;
  const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) return true;
  return data === true;
}
