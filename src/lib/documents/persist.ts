import "server-only";
import { createClient } from "@/lib/supabase/server";
import { calculateTotals, type Totals } from "./totals";
import type { DocumentType } from "./types";
import type { VatMode, WithholdingRateBp } from "@/config/tax";

export interface PersistItem {
  name: string;
  quantity: string;
  unit: string;
  unitPriceSatang: number;
}

export interface PersistDocument {
  id?: string;
  type: DocumentType;
  customerId: string | null;
  issueDate: string;
  dueDate: string | null;
  discountSatang: number;
  shippingSatang: number;
  vatMode: VatMode;
  withholdingRateBp: WithholdingRateBp;
  notes: string;
  sourceDocumentId?: string | null;
  items: PersistItem[];
}

export type PersistResult = { ok: true; id: string; totals: Totals } | { ok: false; reason: "locked" | "quota" | "failed" };

/**
 * คำนวณยอดฝั่ง server (ไม่เชื่อยอดจาก client) แล้วบันทึกผ่าน save_document (atomic)
 */
export async function persistDocument(doc: PersistDocument): Promise<PersistResult> {
  const totals = calculateTotals({
    items: doc.items.map((i) => ({ quantity: i.quantity, unitPriceSatang: i.unitPriceSatang })),
    discountSatang: doc.discountSatang,
    shippingSatang: doc.shippingSatang,
    vatMode: doc.vatMode,
    withholdingRateBp: doc.withholdingRateBp,
  });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_document", {
    p_id: doc.id ?? null,
    p_doc: {
      type: doc.type,
      customer_id: doc.customerId ?? "",
      issue_date: doc.issueDate,
      due_date: doc.dueDate ?? "",
      subtotal_satang: totals.subtotalSatang,
      discount_satang: totals.discountSatang,
      shipping_satang: totals.shippingSatang,
      vat_mode: doc.vatMode,
      vat_satang: totals.vatSatang,
      withholding_rate_bp: doc.withholdingRateBp,
      withholding_satang: totals.withholdingSatang,
      total_satang: totals.totalSatang,
      notes: doc.notes,
      source_document_id: doc.sourceDocumentId ?? "",
    },
    p_items: doc.items.map((i, idx) => ({
      name: i.name,
      quantity: i.quantity.replace(/,/g, ""),
      unit: i.unit,
      unit_price_satang: i.unitPriceSatang,
      amount_satang: totals.lineAmountsSatang[idx],
    })),
  });

  if (error) {
    return { ok: false, reason: error.code === "55000" ? "locked" : error.code === "KGQ01" ? "quota" : "failed" };
  }
  return { ok: true, id: data as string, totals };
}
