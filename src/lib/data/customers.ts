import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sanitizeSearch } from "@/lib/validation/common";
import { outstandingSatang } from "@/lib/documents/status";
import type { DocumentType, StoredStatus } from "@/lib/documents/types";

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  line_id: string | null;
  email: string | null;
  address: string | null;
  tax_id: string | null;
  note: string | null;
  created_at: string;
}

const CUSTOMER_COLUMNS = "id, name, phone, line_id, email, address, tax_id, note, created_at";

interface DocForBalance {
  id: string;
  customer_id: string | null;
  type: DocumentType;
  status: StoredStatus;
  amount_due_satang: number;
  payments: { amount_satang: number; confirmed_at: string | null }[];
}

function paid(doc: DocForBalance) {
  return doc.payments.filter((p) => p.confirmed_at).reduce((s, p) => s + Number(p.amount_satang), 0);
}

/** ยอดค้างจ่ายแยกตามลูกค้า (เฉพาะใบแจ้งหนี้ที่ส่งแล้ว) */
export async function outstandingByCustomer(customerIds?: string[]): Promise<Map<string, number>> {
  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select("id, customer_id, type, status, amount_due_satang, payments(amount_satang, confirmed_at)")
    .eq("type", "invoice")
    .in("status", ["sent", "viewed", "partially_paid"]);
  if (customerIds) query = query.in("customer_id", customerIds);
  const { data } = await query;
  const map = new Map<string, number>();
  for (const d of (data ?? []) as unknown as DocForBalance[]) {
    if (!d.customer_id) continue;
    const owe = outstandingSatang({ ...d, amount_due_satang: Number(d.amount_due_satang) }, paid(d));
    map.set(d.customer_id, (map.get(d.customer_id) ?? 0) + owe);
  }
  return map;
}

export async function listCustomers(search?: string): Promise<Customer[]> {
  const supabase = await createClient();
  let query = supabase.from("customers").select(CUSTOMER_COLUMNS).order("name").limit(200);
  const q = search ? sanitizeSearch(search) : "";
  if (q) query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%,line_id.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) throw new Error("โหลดรายชื่อลูกค้าไม่สำเร็จ");
  return (data ?? []) as Customer[];
}

export async function getCustomer(id: string): Promise<Customer | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("customers").select(CUSTOMER_COLUMNS).eq("id", id).maybeSingle();
  return (data as Customer | null) ?? null;
}
