import { describe, expect, it } from "vitest";
import { businessSettingsSchema } from "./business";

const base = {
  name: "ร้าน",
  kind: "seller",
  promptpay_id: "0812345678",
  address: "",
  tax_id: "",
  phone: "",
  vat_registered: false,
  number_prefix_quotation: "qt",
  number_prefix_invoice: "INV",
  number_prefix_receipt: "RC",
};

describe("businessSettingsSchema", () => {
  it("แปลง prefix เป็นตัวพิมพ์ใหญ่", () => {
    expect(businessSettingsSchema.parse(base).number_prefix_quotation).toBe("QT");
  });
  it("ไม่รับ prefix ภาษาไทยหรือยาวเกิน", () => {
    expect(businessSettingsSchema.safeParse({ ...base, number_prefix_invoice: "ใบแจ้ง" }).success).toBe(false);
    expect(businessSettingsSchema.safeParse({ ...base, number_prefix_invoice: "INVOICE123" }).success).toBe(false);
  });
});
