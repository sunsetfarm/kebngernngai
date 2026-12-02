"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EXTENSION, sniffFileType } from "@/lib/file-sniff";
import { fieldErrors, LOGO_MIME_TYPES, onboardingSchema, validateLogo } from "@/lib/validation/onboarding";

export interface OnboardingState {
  errors?: Record<string, string>;
  message?: string;
}

export async function saveOnboarding(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const user = await requireUser();

  const parsed = onboardingSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    acceptTerms: formData.get("acceptTerms") === "on",
    kind: String(formData.get("kind") ?? ""),
    promptpayId: String(formData.get("promptpayId") ?? ""),
    address: String(formData.get("address") ?? ""),
    taxId: String(formData.get("taxId") ?? ""),
  });
  if (!parsed.success) {
    return { errors: fieldErrors(parsed.error), message: "ยังกรอกข้อมูลไม่ครบหรือไม่ถูกต้อง" };
  }
  const data = parsed.data;

  // ตรวจโลโก้ (ไม่บังคับ) ก่อนบันทึกอะไรลงฐานข้อมูล
  const logo = formData.get("logo");
  let logoFile: { bytes: Uint8Array; type: string } | null = null;
  if (logo instanceof File && logo.size > 0) {
    const sizeError = validateLogo({ size: logo.size, type: logo.type });
    if (sizeError) return { errors: { logo: sizeError } };
    const bytes = new Uint8Array(await logo.arrayBuffer());
    const sniffed = sniffFileType(bytes);
    if (!sniffed || !(LOGO_MIME_TYPES as readonly string[]).includes(sniffed)) {
      return { errors: { logo: "ไฟล์โลโก้ไม่ใช่รูปภาพที่รองรับ" } };
    }
    logoFile = { bytes, type: sniffed };
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  const { data: business, error } = await supabase
    .from("businesses")
    .upsert(
      {
        owner_id: user.id,
        name: data.name,
        kind: data.kind,
        promptpay_id: data.promptpayId.value,
        promptpay_type: data.promptpayId.type,
        address: data.address,
        tax_id: data.taxId,
        onboarded_at: now,
      },
      { onConflict: "owner_id" },
    )
    .select("id")
    .single();

  if (error || !business) {
    return { message: "บันทึกข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  if (logoFile) {
    const path = `${business.id}/logo-${Date.now()}.${EXTENSION[logoFile.type as keyof typeof EXTENSION]}`;
    const { error: uploadError } = await supabase.storage
      .from("logos")
      .upload(path, logoFile.bytes, { contentType: logoFile.type, upsert: false });
    if (!uploadError) {
      await supabase.from("businesses").update({ logo_path: path }).eq("id", business.id);
    }
    // อัปโหลดโลโก้ไม่สำเร็จไม่ควรขวางการเริ่มใช้งาน ผู้ใช้อัปโหลดใหม่ได้ในหน้าตั้งค่า
  }

  await supabase
    .from("profiles")
    .update({ display_name: data.name, terms_accepted_at: now, privacy_accepted_at: now })
    .eq("id", user.id);

  await supabase.from("audit_log").insert({
    business_id: business.id,
    actor_id: user.id,
    actor_type: "owner",
    entity_type: "business",
    entity_id: business.id,
    action: "onboarding_completed",
    details: { kind: data.kind, promptpay_type: data.promptpayId.type, has_logo: Boolean(logoFile) },
  });

  redirect("/dashboard?welcome=1");
}
