import { STATUS_LABEL, type StoredStatus } from "./types";
import { formatBaht } from "@/lib/money";

const ACTOR = { owner: "คุณ", customer: "ลูกค้า", system: "ระบบ" } as const;

const PAYMENT_METHOD: Record<string, string> = {
  transfer: "โอนเงิน",
  promptpay: "พร้อมเพย์",
  cash: "เงินสด",
  other: "อื่นๆ",
};

export function paymentMethodLabel(method: string): string {
  return PAYMENT_METHOD[method] ?? method;
}

/** แปลง audit log เป็นข้อความภาษาไทยที่อ่านง่าย */
export function describeAudit(entry: { actor_type: keyof typeof ACTOR; action: string; details: Record<string, unknown> }): string {
  const who = ACTOR[entry.actor_type] ?? "ระบบ";
  const d = entry.details ?? {};
  const amount = typeof d.amount_satang === "number" ? ` ${formatBaht(d.amount_satang)}` : "";
  switch (entry.action) {
    case "created":
      return `${who}สร้างเอกสาร`;
    case "updated":
      return `${who}แก้ไขเอกสาร`;
    case "status_changed":
      return `สถานะเปลี่ยนเป็น "${STATUS_LABEL[d.to as StoredStatus] ?? d.to}" (โดย${who})`;
    case "public_link_enabled":
      return `${who}เปิดลิงก์ให้ลูกค้า`;
    case "public_link_disabled":
      return `${who}ปิดลิงก์ลูกค้า`;
    case "slip_submitted":
      return `ลูกค้าส่งสลิป${amount}`;
    case "payment_recorded":
      return `${who}บันทึกรับเงิน${amount}`;
    case "payment_confirmed":
      return `${who}ยืนยันรับเงิน${amount}`;
    case "payment_rejected":
      return `${who}ปฏิเสธสลิป${amount}`;
    case "payment_deleted":
      return `${who}ลบรายการรับเงิน${amount}`;
    case "reminder_copied":
      return `${who}คัดลอกข้อความทวงเงิน`;
    default:
      return `${who}: ${entry.action}`;
  }
}
