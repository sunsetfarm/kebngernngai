/**
 * เงินในระบบเก็บเป็น "สตางค์" (integer) เสมอ ห้ามใช้ float ในการคำนวณ
 * 1 บาท = 100 สตางค์
 */

const GROUPING = /\B(?=(\d{3})+(?!\d))/g;

function assertSatang(satang: number): void {
  if (!Number.isSafeInteger(satang)) {
    throw new TypeError(`จำนวนเงินต้องเป็นสตางค์แบบจำนวนเต็ม ได้รับ: ${satang}`);
  }
}

/** 125000 -> "1,250.00" */
export function formatSatang(satang: number): string {
  assertSatang(satang);
  const negative = satang < 0;
  const abs = Math.abs(satang);
  const baht = Math.floor(abs / 100).toString().replace(GROUPING, ",");
  const st = (abs % 100).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${baht}.${st}`;
}

/** 125000 -> "฿1,250.00" */
export function formatBaht(satang: number): string {
  const s = formatSatang(satang);
  return s.startsWith("-") ? `-฿${s.slice(1)}` : `฿${s}`;
}

/**
 * แปลงข้อความที่ผู้ใช้พิมพ์ (เช่น "1,250.5" หรือ "฿99") เป็นสตางค์ โดยไม่ผ่าน float
 * คืนค่า null ถ้ารูปแบบไม่ถูกต้อง หรือมีทศนิยมเกิน 2 ตำแหน่ง
 */
export function parseBahtToSatang(input: string): number | null {
  const cleaned = input.replace(/[฿,\s]/g, "").replace(/บาท$/, "");
  const match = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, sign, whole, frac = ""] = match;
  const satang = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(satang)) return null;
  return sign ? -satang : satang;
}

/** สำหรับส่งให้ไลบรารีภายนอกที่ต้องการหน่วยบาท (เช่น QR) เท่านั้น ห้ามนำไปคำนวณต่อ */
export function satangToBahtNumber(satang: number): number {
  assertSatang(satang);
  return satang / 100;
}
