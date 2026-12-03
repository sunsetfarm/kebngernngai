import { z } from "zod";
import { WITHHOLDING_RATES_BP } from "@/config/tax";
import { parseBahtToSatang } from "@/lib/money";
import { parseQuantityMilli } from "@/lib/documents/totals";
import { DOCUMENT_TYPES } from "@/lib/documents/types";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const bahtAmount = (label: string, { allowEmpty = true } = {}) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === "" && allowEmpty) return 0;
      const s = parseBahtToSatang(v);
      if (s === null || s < 0) {
        ctx.addIssue({ code: "custom", message: `${label}ไม่ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)` });
        return z.NEVER;
      }
      return s;
    });

export const documentItemSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อรายการ").max(300, "ชื่อรายการยาวเกินไป"),
  quantity: z
    .string()
    .trim()
    .refine((v) => parseQuantityMilli(v) !== null, "จำนวนต้องมากกว่า 0 (ทศนิยมไม่เกิน 3 ตำแหน่ง)"),
  unit: z.string().trim().max(30, "หน่วยยาวเกินไป").default(""),
  unit_price: bahtAmount("ราคาต่อหน่วย", { allowEmpty: false }),
  save_template: z.boolean().default(false),
});

export const documentFormSchema = z
  .object({
    id: z.uuid().optional(),
    type: z.enum(DOCUMENT_TYPES),
    customer_id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
    issue_date: z.string().regex(DATE, "วันที่ไม่ถูกต้อง"),
    due_date: z.union([z.string().regex(DATE, "วันที่ไม่ถูกต้อง"), z.literal("")]).transform((v) => v || null),
    discount: bahtAmount("ส่วนลด"),
    shipping: bahtAmount("ค่าจัดส่ง"),
    vat_mode: z.enum(["none", "exclusive", "inclusive"]),
    withholding_rate_bp: z.coerce
      .number()
      .refine((v): v is (typeof WITHHOLDING_RATES_BP)[number] => (WITHHOLDING_RATES_BP as readonly number[]).includes(v), "อัตราหัก ณ ที่จ่ายไม่ถูกต้อง"),
    notes: z.string().trim().max(2000, "หมายเหตุยาวเกินไป").default(""),
    source_document_id: z.uuid().optional(),
    items: z.array(documentItemSchema).min(1, "ต้องมีรายการอย่างน้อย 1 รายการ").max(100, "รายการมากเกินไป"),
  })
  .refine((d) => !d.due_date || d.due_date >= d.issue_date, {
    path: ["due_date"],
    message: "วันครบกำหนดต้องไม่ก่อนวันที่ออกเอกสาร",
    // ตรวจวันที่แม้ช่องอื่นจะผิด เพื่อแสดง error ครบในครั้งเดียว
    when(payload) {
      const v = payload.value as { issue_date?: unknown; due_date?: unknown };
      return typeof v.issue_date === "string" && DATE.test(v.issue_date) && typeof v.due_date === "string";
    },
  });

export type DocumentFormInput = z.input<typeof documentFormSchema>;
export type DocumentFormData = z.output<typeof documentFormSchema>;

/** แปลง error ของ zod เป็น key แบบ "items.0.name" */
export function documentErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}
