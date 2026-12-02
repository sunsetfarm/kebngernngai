/**
 * ตรวจรูปแบบเบอร์โทรและเลขประจำตัว 13 หลัก
 * ใช้ได้ทั้งฝั่ง client และ server
 */

export function digitsOnly(input: string): string {
  return input.replace(/\D/g, "");
}

/**
 * ตรวจหลักตรวจสอบ (check digit) ของเลข 13 หลัก
 * สูตร: ผลรวมของหลักที่ 1-12 คูณน้ำหนัก 13..2, หลักที่ 13 = (11 - ผลรวม mod 11) mod 10
 * ใช้กับเลขประจำตัวประชาชน และเลขประจำตัวผู้เสียภาษี 13 หลัก
 * TODO(เจ้าของระบบตรวจ): ยืนยันว่าเลขนิติบุคคลทุกประเภทใช้สูตรเดียวกัน (ดู DECISIONS.md)
 */
export function isValidThai13DigitId(input: string): boolean {
  const id = digitsOnly(input);
  if (!/^\d{13}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  const check = (11 - (sum % 11)) % 10;
  return check === Number(id[12]);
}

/** เบอร์มือถือไทย 10 หลัก ขึ้นต้นด้วย 0 (รับรูปแบบที่มีขีด/เว้นวรรค/+66) */
export function normalizeThaiMobile(input: string): string | null {
  let d = digitsOnly(input);
  if (d.startsWith("66") && d.length === 11) d = `0${d.slice(2)}`;
  return /^0\d{9}$/.test(d) ? d : null;
}

export type PromptPayIdType = "phone" | "national_id";

export interface PromptPayIdResult {
  ok: true;
  type: PromptPayIdType;
  value: string;
}

export interface PromptPayIdError {
  ok: false;
  message: string;
}

/**
 * ตรวจหมายเลข PromptPay: เบอร์มือถือ 10 หลัก หรือเลข 13 หลัก (บัตรประชาชน/ผู้เสียภาษี)
 * e-Wallet ID (15 หลัก) ยังไม่รองรับในเฟสแรก
 */
export function parsePromptPayId(input: string): PromptPayIdResult | PromptPayIdError {
  const d = digitsOnly(input);
  if (d.length === 0) return { ok: false, message: "กรุณากรอกหมายเลขพร้อมเพย์" };

  const phone = normalizeThaiMobile(input);
  if (phone) return { ok: true, type: "phone", value: phone };

  if (d.length === 13) {
    return isValidThai13DigitId(d)
      ? { ok: true, type: "national_id", value: d }
      : { ok: false, message: "เลข 13 หลักไม่ถูกต้อง ลองตรวจอีกครั้ง" };
  }
  return {
    ok: false,
    message: "ใช้เบอร์มือถือ 10 หลัก หรือเลขบัตรประชาชน/เลขผู้เสียภาษี 13 หลัก",
  };
}

/** แสดงเบอร์/เลขแบบอ่านง่าย: 081-234-5678 / 1-2345-67890-12-3 */
export function formatPromptPayId(value: string): string {
  const d = digitsOnly(value);
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 13)
    return `${d[0]}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d[12]}`;
  return d;
}

/** ปิดบังบางส่วน สำหรับแสดงบนหน้าสาธารณะ: 081-xxx-5678 */
export function maskPromptPayId(value: string): string {
  const d = digitsOnly(value);
  if (d.length === 10) return `${d.slice(0, 3)}-xxx-${d.slice(6)}`;
  if (d.length === 13) return `x-xxxx-xxxxx-${d.slice(10, 12)}-${d[12]}`;
  return "xxxx";
}
