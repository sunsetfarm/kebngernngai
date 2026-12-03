import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * ส่งออกข้อมูลทั้งหมดของธุรกิจ (สิทธิของเจ้าของข้อมูลตาม PDPA)
 * อ่านผ่าน RLS จึงได้เฉพาะข้อมูลของผู้ใช้ที่ login อยู่
 */
export async function exportMyData(user: { id: string; email: string | null }) {
  const supabase = await createClient();
  const q = async (table: string, columns = "*") => {
    const { data, error } = await supabase.from(table).select(columns);
    if (error) throw new Error(`export ${table} failed`);
    return data ?? [];
  };
  const [businesses, customers, documents, items, payments, templates, subscriptions, audit, stores, storeBlocks] = await Promise.all([
    q("businesses"),
    q("customers"),
    q("documents"),
    q("document_items"),
    q("payments"),
    q("item_templates"),
    q("subscriptions", "plan, status, billing_interval, payment_method, plan_expires_at, current_period_end, created_at"),
    q("audit_log", "actor_type, entity_type, entity_id, action, details, created_at"),
    q("stores"),
    q("store_blocks"),
  ]);
  return {
    exported_at: new Date().toISOString(),
    note: "จำนวนเงินทุกช่องที่ลงท้ายด้วย _satang มีหน่วยเป็นสตางค์ (100 สตางค์ = 1 บาท) วันที่เป็นเวลา UTC",
    account: { id: user.id, email: user.email },
    business: businesses[0] ?? null,
    customers,
    documents,
    document_items: items,
    payments,
    item_templates: templates,
    subscription: subscriptions[0] ?? null,
    audit_log: audit,
    store: stores[0] ?? null,
    store_blocks: storeBlocks,
  };
}
