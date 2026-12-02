"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOnboardedBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDocument } from "@/lib/data/documents";
import { parseBahtToSatang } from "@/lib/money";
import { formString, uuidSchema } from "@/lib/validation/common";
import { todayInBangkok } from "@/lib/date-th";
import type { FormState } from "@/lib/form-state";

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function audit(
  supabase: Supabase,
  businessId: string,
  userId: string,
  entityId: string,
  action: string,
  details: Record<string, unknown> = {},
) {
  await supabase.from("audit_log").insert({
    business_id: businessId,
    actor_id: userId,
    actor_type: "owner",
    entity_type: "document",
    entity_id: entityId,
    action,
    details,
  });
}

async function loadOwned(fd: FormData) {
  const ctx = await requireOnboardedBusiness();
  const id = uuidSchema.safeParse(formString(fd, "id"));
  if (!id.success) redirect("/documents");
  // getDocument ใช้ RLS อยู่แล้ว ได้เฉพาะเอกสารของธุรกิจตัวเอง
  const doc = await getDocument(id.data);
  if (!doc) redirect("/documents");
  const supabase = await createClient();
  return { ...ctx, doc, supabase };
}

/** ส่งเอกสาร: เปิดลิงก์ให้ลูกค้า และเปลี่ยนสถานะร่าง -> ส่งแล้ว */
export async function sendDocument(fd: FormData) {
  const { business, user, doc, supabase } = await loadOwned(fd);
  if (doc.status === "cancelled") redirect(`/documents/${doc.id}`);

  const patch: Record<string, unknown> = { public_enabled: true };
  if (doc.status === "draft") {
    patch.status = "sent";
    patch.sent_at = new Date().toISOString();
  }
  const { error } = await supabase.from("documents").update(patch).eq("id", doc.id);
  if (error) redirect(`/documents/${doc.id}?error=action`);
  if (!doc.public_enabled) await audit(supabase, business.id, user.id, doc.id, "public_link_enabled");
  revalidatePath(`/documents/${doc.id}`);
  redirect(formString(fd, "return") === "remind" ? `/documents/${doc.id}/remind` : `/documents/${doc.id}?shared=1`);
}

/** บันทึกว่าเจ้าของคัดลอก/ส่งข้อความทวงเงิน (ไว้ดูในประวัติเอกสาร) */
export async function logReminderCopied(id: string, tone: string) {
  const { business, user } = await requireOnboardedBusiness();
  if (!uuidSchema.safeParse(id).success || !["friendly", "polite", "firm"].includes(tone)) return;
  const doc = await getDocument(id);
  if (!doc) return;
  const supabase = await createClient();
  await audit(supabase, business.id, user.id, doc.id, "reminder_copied", { tone });
}

/** ปิดลิงก์ลูกค้า (ลูกค้าจะเปิดลิงก์เดิมไม่ได้) */
export async function disablePublicLink(fd: FormData) {
  const { business, user, doc, supabase } = await loadOwned(fd);
  const { error } = await supabase.from("documents").update({ public_enabled: false }).eq("id", doc.id);
  if (error) redirect(`/documents/${doc.id}?error=action`);
  await audit(supabase, business.id, user.id, doc.id, "public_link_disabled");
  revalidatePath(`/documents/${doc.id}`);
  redirect(`/documents/${doc.id}?linkoff=1`);
}

/** ยกเลิกเอกสาร (ทำไม่ได้ถ้ารับเงินครบแล้ว) */
export async function cancelDocument(fd: FormData) {
  const { doc, supabase } = await loadOwned(fd);
  if (doc.status === "paid" || doc.status === "cancelled") redirect(`/documents/${doc.id}?error=cancel`);
  const { error } = await supabase
    .from("documents")
    .update({ status: "cancelled", public_enabled: false })
    .eq("id", doc.id);
  if (error) redirect(`/documents/${doc.id}?error=action`);
  revalidatePath(`/documents/${doc.id}`);
  redirect(`/documents/${doc.id}?cancelled=1`);
}

const PAYMENT_METHODS = ["transfer", "promptpay", "cash", "other"] as const;

const recordSchema = z.object({
  amount: z.string().transform((v, ctx) => {
    const s = parseBahtToSatang(v);
    if (s === null || s <= 0) {
      ctx.addIssue({ code: "custom", message: "กรอกยอดเงินให้ถูกต้อง เช่น 1500 หรือ 1,500.50" });
      return z.NEVER;
    }
    return s;
  }),
  method: z.enum(PAYMENT_METHODS, "เลือกช่องทางรับเงิน"),
  paid_on: z.iso.date("เลือกวันที่รับเงิน"),
  note: z.string().trim().max(1000, "หมายเหตุยาวเกินไป"),
});

/** บันทึกรับเงินด้วยตัวเอง (เช่น รับเงินสด หรือโอนแต่ลูกค้าไม่ได้ส่งสลิปผ่านลิงก์) */
export async function recordPayment(_prev: FormState, fd: FormData): Promise<FormState> {
  const { business, user, doc, supabase } = await loadOwned(fd);
  if (doc.type !== "invoice") return { message: "บันทึกรับเงินได้เฉพาะใบแจ้งหนี้" };
  if (doc.status === "cancelled") return { message: "เอกสารนี้ถูกยกเลิกแล้ว" };
  if (doc.status === "draft") return { message: "ส่งเอกสารให้ลูกค้าก่อน แล้วจึงบันทึกรับเงิน" };

  const parsed = recordSchema.safeParse({
    amount: formString(fd, "amount"),
    method: formString(fd, "method"),
    paid_on: formString(fd, "paid_on"),
    note: formString(fd, "note"),
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, message: "ข้อมูลยังไม่ถูกต้อง" };
  }
  const p = parsed.data;
  if (p.paid_on > todayInBangkok()) return { errors: { paid_on: "วันที่รับเงินต้องไม่เป็นวันในอนาคต" } };

  const { data: paidRows } = await supabase
    .from("payments")
    .select("amount_satang")
    .eq("document_id", doc.id)
    .not("confirmed_at", "is", null);
  const paid = (paidRows ?? []).reduce((s: number, r: { amount_satang: number }) => s + Number(r.amount_satang), 0);
  const outstanding = doc.amount_due_satang - paid;
  if (p.amount > outstanding) {
    return { errors: { amount: `ยอดเกินยอดค้างชำระ (ค้าง ${(outstanding / 100).toLocaleString("th-TH", { minimumFractionDigits: 2 })} บาท)` } };
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("payments").insert({
    document_id: doc.id,
    business_id: business.id,
    amount_satang: p.amount,
    method: p.method,
    source: "owner",
    // เก็บเป็นเที่ยงวันเวลาไทย เพื่อไม่ให้วันที่เลื่อนข้ามวันเมื่อแปลงเขตเวลา
    paid_at: `${p.paid_on}T12:00:00+07:00`,
    confirmed_at: now,
    confirmed_by: user.id,
    note: p.note || null,
  });
  if (error) return { message: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  await audit(supabase, business.id, user.id, doc.id, "payment_recorded", { amount_satang: p.amount, method: p.method });
  revalidatePath(`/documents/${doc.id}`);
  redirect(`/documents/${doc.id}?paid=1`);
}

async function loadPayment(fd: FormData) {
  const ctx = await loadOwned(fd);
  const pid = uuidSchema.safeParse(formString(fd, "payment_id"));
  if (!pid.success) redirect(`/documents/${ctx.doc.id}`);
  const { data } = await ctx.supabase
    .from("payments")
    .select("id, amount_satang, confirmed_at, rejected_at, slip_path")
    .eq("id", pid.data)
    .eq("document_id", ctx.doc.id)
    .maybeSingle();
  if (!data) redirect(`/documents/${ctx.doc.id}`);
  return { ...ctx, payment: { ...data, amount_satang: Number(data.amount_satang) } };
}

/** ยืนยันสลิปที่ลูกค้าส่งมา = รับเงินแล้ว (สถานะเอกสารคำนวณใหม่ในฐานข้อมูล) */
export async function confirmPayment(fd: FormData) {
  const { business, user, doc, supabase, payment } = await loadPayment(fd);
  if (doc.status === "cancelled" || payment.confirmed_at || payment.rejected_at) redirect(`/documents/${doc.id}`);
  const { error } = await supabase
    .from("payments")
    .update({ confirmed_at: new Date().toISOString(), confirmed_by: user.id })
    .eq("id", payment.id);
  if (error) redirect(`/documents/${doc.id}?error=action`);
  await audit(supabase, business.id, user.id, doc.id, "payment_confirmed", { amount_satang: payment.amount_satang });
  revalidatePath(`/documents/${doc.id}`);
  redirect(`/documents/${doc.id}?confirmed=1`);
}

export async function rejectPayment(fd: FormData) {
  const { business, user, doc, supabase, payment } = await loadPayment(fd);
  if (payment.confirmed_at || payment.rejected_at) redirect(`/documents/${doc.id}`);
  const { error } = await supabase.from("payments").update({ rejected_at: new Date().toISOString() }).eq("id", payment.id);
  if (error) redirect(`/documents/${doc.id}?error=action`);
  await audit(supabase, business.id, user.id, doc.id, "payment_rejected", { amount_satang: payment.amount_satang });
  revalidatePath(`/documents/${doc.id}`);
  redirect(`/documents/${doc.id}?rejected=1`);
}

/** ลบรายการรับเงินที่บันทึกผิด (สลิปที่แนบไว้จะถูกลบด้วย) */
export async function deletePayment(fd: FormData) {
  const { business, user, doc, supabase, payment } = await loadPayment(fd);
  const { error } = await supabase.from("payments").delete().eq("id", payment.id);
  if (error) redirect(`/documents/${doc.id}?error=action`);
  // storage ไม่มี policy ให้เจ้าของลบ จึงลบด้วย service role หลังตรวจแล้วว่าเป็นของธุรกิจนี้
  if (payment.slip_path?.startsWith(`${business.id}/`)) {
    await createAdminClient().storage.from("slips").remove([payment.slip_path]);
  }
  await audit(supabase, business.id, user.id, doc.id, "payment_deleted", { amount_satang: payment.amount_satang });
  revalidatePath(`/documents/${doc.id}`);
  redirect(`/documents/${doc.id}?pdeleted=1`);
}
