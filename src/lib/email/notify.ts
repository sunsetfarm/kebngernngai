import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "./send";
import type { EmailContent } from "./templates";

/** อีเมลเจ้าของร้าน (จาก Supabase Auth) และชื่อร้าน */
export async function ownerContact(businessId: string): Promise<{ email: string; businessName: string } | null> {
  const admin = createAdminClient();
  const { data: biz } = await admin.from("businesses").select("name, owner_id").eq("id", businessId).maybeSingle();
  if (!biz) return null;
  const { data } = await admin.auth.admin.getUserById(biz.owner_id as string);
  const email = data.user?.email;
  return email ? { email, businessName: biz.name as string } : null;
}

/**
 * ส่งอีเมลถึงเจ้าของร้าน ครั้งเดียวต่อ (kind, ref) ถ้าระบุ ref
 * คืน false ถ้าเคยส่งแล้ว หรือหาอีเมลไม่เจอ
 */
export async function notifyOwner(
  businessId: string,
  build: (businessName: string) => EmailContent,
  once?: { kind: string; ref: string },
): Promise<boolean> {
  try {
    const admin = createAdminClient();
    if (once) {
      const { error } = await admin.from("notification_log").insert({ business_id: businessId, kind: once.kind, ref: once.ref });
      if (error) return false; // ส่งไปแล้ว (unique) หรือบันทึกไม่ได้
    }
    const contact = await ownerContact(businessId);
    if (!contact) return false;
    const result = await sendEmail(contact.email, build(contact.businessName));
    if (result === "failed" && once) {
      // ให้ส่งใหม่ได้รอบหน้า
      await admin.from("notification_log").delete().match({ business_id: businessId, kind: once.kind, ref: once.ref });
    }
    return result !== "failed";
  } catch (e) {
    console.error("[notify]", e instanceof Error ? e.message : e);
    return false;
  }
}
