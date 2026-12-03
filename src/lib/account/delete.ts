import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, isBillingConfigured } from "@/lib/billing/stripe";

/** ลบไฟล์ทั้งหมดใต้โฟลเดอร์ (รวมโฟลเดอร์ย่อย) ใน bucket */
async function removeFolder(admin: SupabaseClient, bucket: string, prefix: string): Promise<void> {
  for (;;) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
    if (error || !data?.length) return;
    const files = data.filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
    const folders = data.filter((f) => !f.id).map((f) => `${prefix}/${f.name}`);
    for (const folder of folders) await removeFolder(admin, bucket, folder);
    if (files.length) await admin.storage.from(bucket).remove(files);
    if (data.length < 1000) return;
  }
}

/**
 * ลบบัญชีและข้อมูลทั้งหมดแบบถาวร
 * 1) ยกเลิกการตัดบัตร Stripe (ถ้ามี) 2) ลบไฟล์โลโก้/สลิป 3) ลบผู้ใช้ -> ฐานข้อมูลลบข้อมูลที่ผูกกันทั้งหมด (on delete cascade)
 */
export async function deleteAccount(userId: string, businessId: string | null): Promise<void> {
  const admin = createAdminClient();
  if (businessId) {
    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_subscription_id, status")
      .eq("business_id", businessId)
      .maybeSingle();
    if (sub?.stripe_subscription_id && isBillingConfigured() && ["active", "trialing", "past_due"].includes(sub.status)) {
      await getStripe().subscriptions.cancel(sub.stripe_subscription_id);
    }
    await removeFolder(admin, "logos", businessId);
    await removeFolder(admin, "slips", businessId);
    await removeFolder(admin, "store-media", businessId);
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(`delete user failed: ${error.message}`);
}
