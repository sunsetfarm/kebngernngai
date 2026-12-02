"use server";

import { redirect } from "next/navigation";
import { requireOnboardedBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDocument } from "@/lib/data/documents";
import { persistDocument } from "@/lib/documents/persist";
import { TotalsError } from "@/lib/documents/totals";
import { NEXT_TYPE, type DocumentType } from "@/lib/documents/types";
import { documentErrors, documentFormSchema } from "@/lib/validation/document";
import { formString, uuidSchema } from "@/lib/validation/common";
import { todayInBangkok } from "@/lib/date-th";
import type { FormState } from "@/lib/form-state";
import { QUOTA_MESSAGE } from "@/config/plans";

export async function saveDocument(_prev: FormState, fd: FormData): Promise<FormState> {
  const { business } = await requireOnboardedBusiness();

  let raw: unknown;
  try {
    raw = JSON.parse(formString(fd, "payload"));
  } catch {
    return { message: "ข้อมูลไม่ถูกต้อง ลองใหม่อีกครั้ง" };
  }
  const parsed = documentFormSchema.safeParse(raw);
  if (!parsed.success) return { errors: documentErrors(parsed.error), message: "ยังกรอกข้อมูลไม่ครบหรือไม่ถูกต้อง" };
  const d = parsed.data;

  // VAT ใช้ได้เฉพาะร้านที่ตั้งค่าว่าจด VAT (ตรวจฝั่ง server ด้วย)
  const vatMode = business.vat_registered ? d.vat_mode : "none";

  let result;
  try {
    result = await persistDocument({
      id: d.id,
      type: d.type,
      customerId: d.customer_id,
      issueDate: d.issue_date,
      dueDate: d.type === "receipt" ? null : d.due_date,
      discountSatang: d.discount,
      shippingSatang: d.shipping,
      vatMode,
      withholdingRateBp: d.withholding_rate_bp,
      notes: d.notes,
      sourceDocumentId: d.source_document_id ?? null,
      items: d.items.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit, unitPriceSatang: i.unit_price })),
    });
  } catch (e) {
    if (e instanceof TotalsError) return { message: e.message };
    throw e;
  }

  if (!result.ok) {
    return {
      message:
        result.reason === "locked"
          ? "เอกสารนี้มีการรับเงินหรือถูกยกเลิกแล้ว จึงแก้ไขไม่ได้ (ทำสำเนาเพื่อออกใบใหม่ได้)"
          : result.reason === "quota"
            ? QUOTA_MESSAGE.documents
            : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }

  // บันทึกรายการที่ติ๊ก "ใช้บ่อย" เป็นเทมเพลต (ข้ามชื่อที่มีอยู่แล้ว)
  const toSave = d.items.filter((i) => i.save_template);
  if (toSave.length) {
    const supabase = await createClient();
    const { data: existing } = await supabase.from("item_templates").select("name");
    const names = new Set((existing ?? []).map((t: { name: string }) => t.name));
    const rows = toSave
      .filter((i) => !names.has(i.name))
      .map((i) => ({ business_id: business.id, name: i.name, unit: i.unit || null, unit_price_satang: i.unit_price }));
    if (rows.length) await supabase.from("item_templates").insert(rows);
  }

  redirect(`/documents/${result.id}${d.id ? "?saved=1" : "?created=1"}`);
}

/** สร้างเอกสารใหม่จากเอกสารเดิม: แปลงประเภท (ใบเสนอราคา -> ใบแจ้งหนี้ -> ใบเสร็จ) หรือทำสำเนา */
async function deriveDocument(sourceId: string, targetType: DocumentType, mode: "convert" | "duplicate") {
  await requireOnboardedBusiness();
  const src = await getDocument(sourceId);
  if (!src) redirect("/documents");

  const today = todayInBangkok();
  let dueDate: string | null = null;
  if (targetType !== "receipt" && src.due_date) {
    // คงจำนวนวันเครดิตเท่าเดิม
    const days = Math.round((Date.parse(src.due_date) - Date.parse(src.issue_date)) / 86_400_000);
    dueDate = new Date(Date.parse(`${today}T00:00:00Z`) + Math.max(0, days) * 86_400_000).toISOString().slice(0, 10);
  }

  const result = await persistDocument({
    type: targetType,
    customerId: src.customer?.id ?? null,
    issueDate: today,
    dueDate,
    discountSatang: src.discount_satang,
    shippingSatang: src.shipping_satang,
    vatMode: src.vat_mode,
    withholdingRateBp: src.withholding_rate_bp,
    notes: src.notes ?? "",
    sourceDocumentId: mode === "convert" ? src.id : null,
    items: src.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit ?? "",
      unitPriceSatang: i.unit_price_satang,
    })),
  });
  if (!result.ok) redirect(`/documents/${sourceId}?error=${result.reason === "quota" ? "quota" : "derive"}`);
  redirect(`/documents/${result.id}?${mode === "convert" ? "converted" : "duplicated"}=1`);
}

export async function convertDocument(fd: FormData) {
  const id = uuidSchema.safeParse(formString(fd, "id"));
  if (!id.success) redirect("/documents");
  const src = await getDocument(id.data);
  const next = src ? NEXT_TYPE[src.type] : null;
  if (!src || !next) redirect(`/documents/${id.data}`);
  await deriveDocument(id.data, next, "convert");
}

export async function duplicateDocument(fd: FormData) {
  const id = uuidSchema.safeParse(formString(fd, "id"));
  if (!id.success) redirect("/documents");
  const src = await getDocument(id.data);
  if (!src) redirect("/documents");
  await deriveDocument(id.data, src.type, "duplicate");
}
