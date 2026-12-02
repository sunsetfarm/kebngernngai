import { z } from "zod";
import { isValidThai13DigitId, parsePromptPayId } from "@/lib/thai-id";

/** schema เดียวกันใช้ทั้งฝั่ง client (ตรวจก่อนกด) และ server (ตรวจจริง) */

export const businessKindSchema = z.enum(["seller", "freelancer"], {
  error: "กรุณาเลือกประเภท",
});

export const onboardingStep1Schema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อร้านหรือชื่อของคุณ").max(120, "ชื่อยาวเกินไป (ไม่เกิน 120 ตัวอักษร)"),
  acceptTerms: z.literal(true, { error: "กรุณายอมรับข้อตกลงและนโยบายความเป็นส่วนตัว" }),
});

export const onboardingStep2Schema = z.object({
  kind: businessKindSchema,
});

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}ยาวเกินไป`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const onboardingStep3Schema = z.object({
  promptpayId: z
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
  taxId: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v === "" || isValidThai13DigitId(v), "เลขผู้เสียภาษีไม่ถูกต้อง (ต้องเป็น 13 หลัก)")
    .transform((v) => (v === "" ? null : v))
    .optional()
    .transform((v) => v ?? null),
});

export const onboardingSchema = onboardingStep1Schema.and(onboardingStep2Schema).and(onboardingStep3Schema);

export type OnboardingInput = z.input<typeof onboardingSchema>;
export type OnboardingData = z.output<typeof onboardingSchema>;

/** ไฟล์โลโก้ */
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export function validateLogo(file: { size: number; type: string }): string | null {
  if (!(LOGO_MIME_TYPES as readonly string[]).includes(file.type)) return "โลโก้ต้องเป็นไฟล์ PNG, JPG หรือ WEBP";
  if (file.size > LOGO_MAX_BYTES) return "ไฟล์โลโก้ใหญ่เกิน 2 MB";
  return null;
}

/** แปลง error ของ zod เป็น { ชื่อช่อง: ข้อความ } สำหรับแสดงใต้ช่องกรอก */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
