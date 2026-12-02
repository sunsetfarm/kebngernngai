import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { publicEnv } from "@/lib/env";

/**
 * Supabase client ฝั่ง server ที่ใช้สิทธิ์ของผู้ใช้ที่ login อยู่ (RLS ทำงานเต็มที่)
 * เรียกได้ใน Server Component, Server Action และ Route Handler
 */
export async function createClient() {
  // ข้อมูลผู้ใช้ต้องอ่านตอน request เสมอ (Supabase ใช้เวลาปัจจุบันตรวจอายุ token)
  await connection();
  const cookieStore = await cookies();
  return createServerClient(publicEnv.supabaseUrl(), publicEnv.supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // เรียกจาก Server Component ตั้ง cookie ไม่ได้ ไม่เป็นไรเพราะ proxy รีเฟรช session ให้แล้ว
        }
      },
    },
  });
}
