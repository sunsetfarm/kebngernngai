import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Business } from "@/lib/auth";
import type { DocumentDetail } from "@/lib/data/documents";

/** token สาธารณะ: hex 48 ตัว (สุ่ม 24 ไบต์) */
export const PUBLIC_TOKEN = /^[0-9a-f]{48}$/;

export interface PublicDocument {
  doc: DocumentDetail;
  /** เฉพาะข้อมูลร้านที่ต้องแสดงบนเอกสาร ไม่รวมข้อมูลภายใน */
  business: Business;
  paidSatang: number;
  pendingSlips: number;
}

/**
 * อ่านเอกสารผ่าน token สำหรับหน้าลูกค้า (ไม่ต้อง login)
 * เปิดเผยเฉพาะข้อมูลที่จำเป็นต่อการจ่ายเงิน และเฉพาะเมื่อร้านเปิดลิงก์ไว้
 */
export async function getPublicDocument(token: string): Promise<PublicDocument | null> {
  if (!PUBLIC_TOKEN.test(token)) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from("documents")
    .select(
      `id, business_id, type, status, number, issue_date, due_date, amount_due_satang, total_satang,
       subtotal_satang, discount_satang, shipping_satang, vat_mode, vat_satang,
       withholding_rate_bp, withholding_satang, notes, source_document_id, created_at, viewed_at,
       customer:customers(id, name, address, tax_id),
       items:document_items(id, position, name, quantity, unit, unit_price_satang, amount_satang),
       source:source_document_id(id, number, type),
       payments(amount_satang, confirmed_at, rejected_at)`,
    )
    .eq("public_token", token)
    .eq("public_enabled", true)
    .neq("status", "draft")
    .order("position", { referencedTable: "document_items" })
    .maybeSingle();
  if (!data) return null;

  const row = data as unknown as DocumentDetail & {
    business_id: string;
    payments: { amount_satang: number; confirmed_at: string | null; rejected_at: string | null }[];
  };
  const { data: biz } = await admin
    .from("businesses")
    .select(
      "id, name, kind, promptpay_id, promptpay_type, address, tax_id, logo_path, phone, vat_registered, number_prefix_quotation, number_prefix_invoice, number_prefix_receipt, onboarded_at",
    )
    .eq("id", row.business_id)
    .single();
  if (!biz) return null;

  const num = (v: unknown) => Number(v ?? 0);
  const doc: DocumentDetail = {
    ...row,
    amount_due_satang: num(row.amount_due_satang),
    total_satang: num(row.total_satang),
    subtotal_satang: num(row.subtotal_satang),
    discount_satang: num(row.discount_satang),
    shipping_satang: num(row.shipping_satang),
    vat_satang: num(row.vat_satang),
    withholding_satang: num(row.withholding_satang),
    customer: row.customer ? { ...row.customer, phone: null, line_id: null } : null,
    items: row.items.map((i) => ({
      ...i,
      quantity: String(i.quantity),
      unit_price_satang: num(i.unit_price_satang),
      amount_satang: num(i.amount_satang),
    })),
  };
  delete (doc as unknown as Record<string, unknown>).payments;
  delete (doc as unknown as Record<string, unknown>).business_id;

  return {
    doc,
    business: biz as Business,
    paidSatang: row.payments.filter((p) => p.confirmed_at).reduce((s, p) => s + num(p.amount_satang), 0),
    pendingSlips: row.payments.filter((p) => !p.confirmed_at && !p.rejected_at).length,
  };
}
