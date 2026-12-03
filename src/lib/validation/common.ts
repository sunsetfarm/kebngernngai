import { z } from "zod";
import { isValidThai13DigitId } from "@/lib/thai-id";

/** ข้อความไม่บังคับ: ตัดช่องว่าง, ค่าว่างกลายเป็น null */
export const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}ยาวเกินไป (ไม่เกิน ${max} ตัวอักษร)`)
    .optional()
    .transform((v) => (v ? v : null));

export const optionalTaxId = z
  .string()
  .optional()
  .transform((v) => (v ?? "").replace(/\D/g, ""))
  .refine((v) => v === "" || isValidThai13DigitId(v), "เลขผู้เสียภาษีไม่ถูกต้อง (ต้องเป็น 13 หลัก)")
  .transform((v) => (v === "" ? null : v));

export const optionalPhone = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^[0-9+\-\s()]{6,20}$/.test(v), "รูปแบบเบอร์โทรไม่ถูกต้อง")
  .transform((v) => (v ? v : null));

export const optionalEmail = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || z.email().safeParse(v).success, "รูปแบบอีเมลไม่ถูกต้อง")
  .transform((v) => (v ? v.toLowerCase() : null));

export const uuidSchema = z.uuid("รหัสไม่ถูกต้อง");

/** ดึงค่าจาก FormData เป็น string (ไม่มีค่า = "") */
export function formString(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

/** ทำให้ข้อความค้นหาปลอดภัยสำหรับ filter ของ PostgREST */
export function sanitizeSearch(q: string): string {
  return q.replace(/[%,()*\\:"']/g, " ").trim().slice(0, 100);
}
