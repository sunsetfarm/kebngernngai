import { z } from "zod";
import { parsePromptPayId } from "@/lib/thai-id";
import { optionalPhone, optionalTaxId, optionalText } from "./common";

const prefix = (label: string) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,8}$/, `${label}: ใช้ตัวอักษรอังกฤษหรือตัวเลข 1-8 ตัว`);

export const businessSettingsSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อร้าน").max(120, "ชื่อยาวเกินไป"),
  kind: z.enum(["seller", "freelancer"]),
  promptpay_id: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const r = parsePromptPayId(v);
      if (!r.ok) {
        ctx.addIssue({ code: "custom", message: r.message });
        return z.NEVER;
      }
      return r;
    }),
  address: optionalText(500, "ที่อยู่"),
  tax_id: optionalTaxId,
  phone: optionalPhone,
  vat_registered: z.boolean(),
  number_prefix_quotation: prefix("ใบเสนอราคา"),
  number_prefix_invoice: prefix("ใบแจ้งหนี้"),
  number_prefix_receipt: prefix("ใบเสร็จ"),
});

export const itemTemplateSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อรายการ").max(300, "ชื่อยาวเกินไป"),
  unit: optionalText(30, "หน่วย"),
  price: z.string().trim().min(1, "กรุณากรอกราคา"),
});
