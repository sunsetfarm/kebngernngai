"use server";

import { after } from "next/server";
import { publicEnv } from "@/lib/env";
import { notifyOwner } from "@/lib/email/notify";
import { slipSubmittedEmail } from "@/lib/email/templates";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { PUBLIC_TOKEN } from "@/lib/data/public-document";
import { EXTENSION, sniffFileType } from "@/lib/file-sniff";
import { parseBahtToSatang } from "@/lib/money";
import { formString } from "@/lib/validation/common";

const SLIP_MAX_BYTES = 5 * 1024 * 1024;
const SLIP_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;

/** ลูกค้าเปิดดูเอกสาร: เรียกจาก browser หลังโหลดหน้า (กันบอทพรีวิวลิงก์ของ LINE นับเป็นการเปิดดู) */
export async function markViewed(token: string): Promise<void> {
  if (!PUBLIC_TOKEN.test(token)) return;
  if (!(await rateLimit("view", 30, 60))) return;
  const admin = createAdminClient();
  const now = new Date().toISOString();
  await admin
    .from("documents")
    .update({ status: "viewed", viewed_at: now })
    .eq("public_token", token)
    .eq("public_enabled", true)
    .eq("status", "sent");
  await admin
    .from("documents")
    .update({ viewed_at: now })
    .eq("public_token", token)
    .eq("public_enabled", true)
    .is("viewed_at", null);
}

export interface SlipState {
  ok?: boolean;
  errors?: Record<string, string>;
  message?: string;
}

const noteSchema = z.string().trim().max(500, "ข้อความยาวเกินไป");

export async function submitSlip(_prev: SlipState, fd: FormData): Promise<SlipState> {
  const token = formString(fd, "token");
  if (!PUBLIC_TOKEN.test(token)) return { message: "ลิงก์ไม่ถูกต้อง" };

  // จำกัด 5 ครั้งต่อชั่วโมงต่อเครื่อง กันสแปม
  if (!(await rateLimit(`slip:${token}`, 5, 3600))) {
    return { message: "ส่งสลิปบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่ หรือติดต่อร้านโดยตรง" };
  }

  const errors: Record<string, string> = {};
  const amount = parseBahtToSatang(formString(fd, "amount"));
  if (amount === null || amount <= 0) errors.amount = "กรุณาใส่ยอดที่โอน";
  const note = noteSchema.safeParse(formString(fd, "note"));
  if (!note.success) errors.note = note.error.issues[0].message;

  const file = fd.get("slip");
  let bytes: Uint8Array | null = null;
  let type: (typeof SLIP_TYPES)[number] | null = null;
  if (!(file instanceof File) || file.size === 0) {
    errors.slip = "กรุณาแนบรูปสลิป";
  } else if (file.size > SLIP_MAX_BYTES) {
    errors.slip = "ไฟล์ใหญ่เกิน 5 MB";
  } else {
    bytes = new Uint8Array(await file.arrayBuffer());
    const sniffed = sniffFileType(bytes);
    if (!sniffed || !(SLIP_TYPES as readonly string[]).includes(sniffed)) errors.slip = "รองรับเฉพาะไฟล์ JPG, PNG หรือ PDF";
    else type = sniffed as (typeof SLIP_TYPES)[number];
  }
  if (Object.keys(errors).length) return { errors };

  const admin = createAdminClient();
  const { data: doc } = await admin
    .from("documents")
    .select("id, business_id, type, status, amount_due_satang, number")
    .eq("public_token", token)
    .eq("public_enabled", true)
    .maybeSingle();
  if (!doc || doc.type !== "invoice" || ["draft", "cancelled", "paid"].includes(doc.status)) {
    return { message: "เอกสารนี้ไม่ได้รอรับเงินแล้ว" };
  }
  if (amount! > Number(doc.amount_due_satang)) {
    return { errors: { amount: "ยอดโอนมากกว่ายอดในใบแจ้งหนี้" } };
  }

  const path = `${doc.business_id}/${doc.id}/${randomUUID()}.${EXTENSION[type!]}`;
  const { error: upErr } = await admin.storage.from("slips").upload(path, bytes!, { contentType: type!, upsert: false });
  if (upErr) return { message: "อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง" };

  const { data: payment, error } = await admin
    .from("payments")
    .insert({
      document_id: doc.id,
      business_id: doc.business_id,
      amount_satang: amount,
      method: "transfer",
      source: "public_slip",
      slip_path: path,
      payer_note: note.success && note.data ? note.data : null,
    })
    .select("id")
    .single();
  if (error || !payment) {
    await admin.storage.from("slips").remove([path]);
    return { message: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  await admin.from("audit_log").insert({
    business_id: doc.business_id,
    actor_type: "customer",
    entity_type: "document",
    entity_id: doc.id,
    action: "slip_submitted",
    details: { payment_id: payment.id, amount_satang: amount },
  });

  // แจ้งเจ้าของร้านทางอีเมลหลังตอบลูกค้าแล้ว (ไม่ทำให้ลูกค้ารอ)
  after(() =>
    notifyOwner(doc.business_id, (businessName) =>
      slipSubmittedEmail({
        businessName,
        documentNumber: doc.number,
        amountSatang: amount!,
        url: `${publicEnv.siteUrl()}/documents/${doc.id}`,
      }),
    ),
  );

  return { ok: true };
}
