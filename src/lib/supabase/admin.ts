import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/**
 * Supabase client สิทธิ์ service role: ข้าม RLS ได้ ใช้เฉพาะงานฝั่ง server ที่ไม่มีผู้ใช้ login
 * (หน้าลิงก์สาธารณะ, webhook) และต้องกรองข้อมูลเองทุกครั้ง ห้าม import ในโค้ดฝั่ง client
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("ไม่ได้ตั้งค่า SUPABASE_SECRET_KEY (ดู .env.example)");
  return createClient(publicEnv.supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
