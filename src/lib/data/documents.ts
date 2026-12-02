import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sanitizeSearch } from "@/lib/validation/common";
import type { DocumentType, StoredStatus } from "@/lib/documents/types";
import type { VatMode, WithholdingRateBp } from "@/config/tax";

export interface DocumentListItem {
  id: string;
  type: DocumentType;
  status: StoredStatus;
  number: string;
  issue_date: string;
  due_date: string | null;
  amount_due_satang: number;
  total_satang: number;
  customer: { id: string; name: string } | null;
}

export interface DocumentItemRow {
  id: string;
  position: number;
  name: string;
  quantity: string;
  unit: string | null;
  unit_price_satang: number;
  amount_satang: number;
}

export interface DocumentDetail extends DocumentListItem {
  subtotal_satang: number;
  discount_satang: number;
  shipping_satang: number;
  vat_mode: VatMode;
  vat_satang: number;
  withholding_rate_bp: WithholdingRateBp;
  withholding_satang: number;
  notes: string | null;
  source_document_id: string | null;
  created_at: string;
  customer: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    tax_id: string | null;
    line_id: string | null;
  } | null;
  items: DocumentItemRow[];
  source: { id: string; number: string; type: DocumentType } | null;
  public_token?: string;
  public_enabled?: boolean;
  sent_at?: string | null;
  viewed_at?: string | null;
}

const LIST_COLUMNS =
  "id, type, status, number, issue_date, due_date, amount_due_satang, total_satang, customer:customers(id, name)";

/** Supabase คืน bigint เป็น number อยู่แล้ว แต่บังคับให้แน่ใจ */
function normalize<T extends object>(row: T): T {
  const out: Record<string, unknown> = { ...(row as Record<string, unknown>) };
  for (const [k, v] of Object.entries(out)) {
    if (k.endsWith("_satang") && v !== null) out[k] = Number(v);
  }
  return out as T;
}

export async function listDocuments(opts: {
  type?: DocumentType;
  customerId?: string;
  search?: string;
  limit?: number;
}): Promise<DocumentListItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select(LIST_COLUMNS)
    .order("issue_date", { ascending: false })
    .order("number", { ascending: false })
    .limit(opts.limit ?? 100);
  if (opts.type) query = query.eq("type", opts.type);
  if (opts.customerId) query = query.eq("customer_id", opts.customerId);
  const q = opts.search ? sanitizeSearch(opts.search) : "";
  if (q) query = query.ilike("number", `%${q}%`);
  const { data, error } = await query;
  if (error) throw new Error("โหลดรายการเอกสารไม่สำเร็จ");
  return ((data ?? []) as unknown as DocumentListItem[]).map(normalize);
}

export async function getDocument(id: string): Promise<DocumentDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select(
      `id, type, status, number, issue_date, due_date, amount_due_satang, total_satang,
       subtotal_satang, discount_satang, shipping_satang, vat_mode, vat_satang,
       withholding_rate_bp, withholding_satang, notes, source_document_id, created_at,
       public_token, public_enabled, sent_at, viewed_at,
       customer:customers(id, name, phone, address, tax_id, line_id),
       items:document_items(id, position, name, quantity, unit, unit_price_satang, amount_satang),
       source:source_document_id(id, number, type)`,
    )
    .eq("id", id)
    .order("position", { referencedTable: "document_items" })
    .maybeSingle();
  if (!data) return null;
  const doc = normalize(data as unknown as DocumentDetail);
  doc.items = doc.items.map((i) => ({ ...normalize(i), quantity: String(i.quantity) }));
  return doc;
}

/** เอกสารที่สร้างต่อจากเอกสารนี้ (เช่น ใบแจ้งหนี้ที่แปลงจากใบเสนอราคา) */
export async function getDerivedDocuments(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("id, number, type").eq("source_document_id", id);
  return (data ?? []) as { id: string; number: string; type: DocumentType }[];
}

export interface ItemTemplate {
  id: string;
  name: string;
  unit: string | null;
  unit_price_satang: number;
}

export async function listItemTemplates(): Promise<ItemTemplate[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("item_templates").select("id, name, unit, unit_price_satang").order("name");
  return ((data ?? []) as ItemTemplate[]).map(normalize);
}

export interface PaymentRow {
  id: string;
  amount_satang: number;
  method: "transfer" | "promptpay" | "cash" | "other";
  source: "owner" | "public_slip";
  slip_path: string | null;
  slip_url: string | null;
  paid_at: string;
  confirmed_at: string | null;
  rejected_at: string | null;
  note: string | null;
  payer_note: string | null;
}

/** การรับเงินของเอกสาร พร้อมลิงก์ดูสลิปแบบหมดอายุใน 10 นาที */
export async function listPayments(documentId: string): Promise<PaymentRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("payments")
    .select("id, amount_satang, method, source, slip_path, paid_at, confirmed_at, rejected_at, note, payer_note")
    .eq("document_id", documentId)
    .order("paid_at", { ascending: false });
  const rows = (data ?? []) as Omit<PaymentRow, "slip_url">[];
  return Promise.all(
    rows.map(async (p) => {
      let slip_url: string | null = null;
      if (p.slip_path) {
        const { data: signed } = await supabase.storage.from("slips").createSignedUrl(p.slip_path, 600);
        slip_url = signed?.signedUrl ?? null;
      }
      return { ...p, amount_satang: Number(p.amount_satang), slip_url };
    }),
  );
}

export interface AuditEntry {
  id: number;
  actor_type: "owner" | "customer" | "system";
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

export async function listAuditTrail(entityId: string): Promise<AuditEntry[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_log")
    .select("id, actor_type, action, details, created_at")
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(50);
  return (data ?? []) as AuditEntry[];
}
