import { describe, expect, it } from "vitest";
import { documentErrors, documentFormSchema, type DocumentFormInput } from "./document";

const valid: DocumentFormInput = {
  type: "invoice",
  customer_id: "",
  issue_date: "2026-12-02",
  due_date: "2026-12-09",
  discount: "",
  shipping: "50",
  vat_mode: "none",
  withholding_rate_bp: "300",
  notes: "",
  items: [{ name: "ออกแบบโลโก้", quantity: "1", unit: "งาน", unit_price: "1,500.50" }],
};

describe("documentFormSchema", () => {
  it("แปลงเงินเป็นสตางค์", () => {
    const d = documentFormSchema.parse(valid);
    expect(d.items[0].unit_price).toBe(150_050);
    expect(d.discount).toBe(0);
    expect(d.shipping).toBe(5_000);
    expect(d.withholding_rate_bp).toBe(300);
    expect(d.customer_id).toBeNull();
  });

  it("ระบุช่องที่ผิดเป็น path", () => {
    const r = documentFormSchema.safeParse({
      ...valid,
      due_date: "2026-11-01",
      items: [{ name: "", quantity: "0", unit: "", unit_price: "1.234" }],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const e = documentErrors(r.error);
      expect(Object.keys(e).sort()).toEqual(["due_date", "items.0.name", "items.0.quantity", "items.0.unit_price"]);
    }
  });

  it("ไม่รับอัตราหักแปลกๆ และต้องมีรายการ", () => {
    expect(documentFormSchema.safeParse({ ...valid, withholding_rate_bp: "500" }).success).toBe(false);
    expect(documentFormSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
  });
});
