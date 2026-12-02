import { APP_NAME } from "@/config/app";
import { formatBaht } from "@/lib/money";
import { formatThaiDate } from "@/lib/date-th";

export interface EmailContent {
  subject: string;
  text: string;
}

const footer = `\n\n—\n${APP_NAME}\nอีเมลนี้ส่งอัตโนมัติ ตอบกลับไม่ได้`;

export function slipSubmittedEmail(i: { businessName: string; documentNumber: string; amountSatang: number; url: string }): EmailContent {
  return {
    subject: `ลูกค้าส่งสลิป ${formatBaht(i.amountSatang)} (${i.documentNumber})`,
    text:
      `สวัสดี ${i.businessName}\n\n` +
      `ลูกค้าแจ้งโอนเงิน ${formatBaht(i.amountSatang)} สำหรับเอกสาร ${i.documentNumber}\n` +
      `ตรวจยอดในแอปธนาคารก่อน แล้วกด "ยืนยันรับเงินแล้ว" ที่ลิงก์นี้\n${i.url}` +
      footer,
  };
}

export function paymentFailedEmail(i: { businessName: string; url: string }): EmailContent {
  return {
    subject: `ชำระค่าแพ็กเกจ ${APP_NAME} Pro ไม่สำเร็จ`,
    text:
      `สวัสดี ${i.businessName}\n\n` +
      `การชำระค่าแพ็กเกจ Pro ไม่สำเร็จ กรุณาตรวจสอบหรืออัปเดตวิธีชำระเงินที่ลิงก์นี้\n${i.url}\n\n` +
      `ข้อมูลทั้งหมดของคุณยังอยู่ครบ` +
      footer,
  };
}

export function expiringEmail(i: { businessName: string; days: number; expiresAt: string; renewManually: boolean; url: string }): EmailContent {
  const when = i.days <= 1 ? "พรุ่งนี้" : `ในอีก ${i.days} วัน`;
  return {
    subject: `แพ็กเกจ Pro จะหมดอายุ${when}`,
    text:
      `สวัสดี ${i.businessName}\n\n` +
      `แพ็กเกจ Pro ของคุณจะหมดอายุ${when} (${formatThaiDate(i.expiresAt)})\n` +
      (i.renewManually
        ? `คุณจ่ายด้วยพร้อมเพย์ ซึ่งไม่มีการตัดเงินอัตโนมัติ ถ้าต้องการใช้ต่อ กรุณาสแกนจ่ายเพื่อต่ออายุที่ลิงก์นี้\n`
        : `ถ้าต้องการใช้ต่อ ต่ออายุได้ที่ลิงก์นี้\n`) +
      `${i.url}\n\n` +
      `ถ้าไม่ต่ออายุ บัญชีจะกลับเป็นแพ็กเกจฟรี ข้อมูลทั้งหมดยังอยู่ครบ` +
      footer,
  };
}

export function expiredEmail(i: { businessName: string; url: string }): EmailContent {
  return {
    subject: `แพ็กเกจ Pro หมดอายุแล้ว`,
    text:
      `สวัสดี ${i.businessName}\n\n` +
      `แพ็กเกจ Pro ของคุณหมดอายุแล้ว ตอนนี้บัญชีใช้แพ็กเกจฟรี ข้อมูลทั้งหมดยังอยู่ครบ\n` +
      `ต่ออายุได้ที่ ${i.url}` +
      footer,
  };
}

/** เลือกอีเมลเตือนหมดอายุที่ควรส่ง (เรียกจาก cron วันละครั้ง) */
export function expiryReminderFor(
  sub: { plan: string; status: string; plan_expires_at: string | null; payment_method?: string | null; cancel_at_period_end?: boolean },
  now: Date,
): { kind: "expiring_7" | "expiring_1" | "expired"; days: number } | null {
  if (sub.plan !== "pro" || !sub.plan_expires_at) return null;
  const autoRenews = sub.payment_method === "card" && !sub.cancel_at_period_end && sub.status === "active";
  const ms = Date.parse(sub.plan_expires_at) - now.getTime();
  const days = Math.ceil(ms / 86_400_000);
  if (ms <= 0) return ms > -2 * 86_400_000 ? { kind: "expired", days: 0 } : null;
  if (autoRenews) return null;
  if (days <= 1) return { kind: "expiring_1", days };
  if (days <= 7) return { kind: "expiring_7", days };
  return null;
}
