import generatePayload from "promptpay-qr";
import { satangToBahtNumber } from "./money";
import { parsePromptPayId } from "./thai-id";

/**
 * สร้าง payload ของ PromptPay QR (มาตรฐาน EMVCo แบบ Merchant-Presented)
 * amountSatang: ถ้าระบุ ธนาคารส่วนใหญ่จะเติมยอดให้อัตโนมัติ
 */
export function buildPromptPayPayload(promptPayId: string, amountSatang?: number): string {
  const parsed = parsePromptPayId(promptPayId);
  if (!parsed.ok) throw new Error(parsed.message);
  if (amountSatang !== undefined) {
    if (!Number.isSafeInteger(amountSatang) || amountSatang <= 0) {
      throw new Error("ยอดเงินใน QR ต้องมากกว่า 0");
    }
  }
  return generatePayload(parsed.value, {
    amount: amountSatang === undefined ? undefined : satangToBahtNumber(amountSatang),
  });
}

/** CRC-16/CCITT-FALSE ตามที่ EMVCo QR กำหนด ใช้ตรวจ payload ใน test */
export function crc16ccitt(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** แยก payload เป็น tag ระดับบนสุด (ใช้ตรวจใน test และ debug) */
export function parseEmvTags(payload: string): Record<string, string> {
  const tags: Record<string, string> = {};
  let i = 0;
  while (i < payload.length) {
    const id = payload.slice(i, i + 2);
    const len = Number(payload.slice(i + 2, i + 4));
    tags[id] = payload.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return tags;
}
