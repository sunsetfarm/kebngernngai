"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/safe-redirect";

export interface LoginState {
  status: "idle" | "sent" | "error";
  message?: string;
  email?: string;
}

const emailSchema = z.email("รูปแบบอีเมลไม่ถูกต้อง").max(254);

function callbackUrl(next: string) {
  return `${publicEnv.siteUrl()}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`;
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: callbackUrl(String(formData.get("next") ?? "")) },
  });

  if (error) {
    // Supabase จำกัดจำนวนครั้งการส่งอีเมล (rate limit) ฝั่ง auth อยู่แล้ว
    const tooMany = error.status === 429;
    return {
      status: "error",
      message: tooMany ? "ขอลิงก์บ่อยเกินไป รอสักครู่แล้วลองใหม่" : "ส่งลิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  return { status: "sent", email: parsed.data };
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(String(formData.get("next") ?? "")) },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export interface CodeState {
  message?: string;
}

const codeSchema = z
  .string()
  .transform((v) => v.replace(/\s/g, ""))
  .pipe(z.string().regex(/^[0-9]{6,10}$/, "กรอกรหัสตัวเลขจากอีเมล"));

/**
 * เข้าสู่ระบบด้วยรหัสตัวเลขในอีเมล (ใช้แทนการกดลิงก์ได้)
 * เหมาะกับกรณีเปิดอีเมลคนละเครื่องกับที่ขอ หรือโปรแกรมอีเมลเปิดลิงก์ไม่ได้
 * ต้องใส่ {{ .Token }} ในแม่แบบอีเมล Magic Link ของ Supabase (ดู README)
 */
export async function verifyEmailCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  const code = codeSchema.safeParse(String(formData.get("code") ?? ""));
  if (!email.success) return { message: "อีเมลไม่ถูกต้อง ขอรหัสใหม่อีกครั้ง" };
  if (!code.success) return { message: code.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error) {
    return { message: error.status === 429 ? "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่" : "รหัสไม่ถูกต้องหรือหมดอายุแล้ว ขอรหัสใหม่ได้" };
  }
  redirect(safeNextPath(String(formData.get("next") ?? "")));
}
