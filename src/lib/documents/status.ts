import type { DisplayStatus, DocumentType, StoredStatus } from "./types";

/** สถานะที่ยังรอเงินอยู่ (ใช้คำนวณเกินกำหนดและยอดค้าง) */
const AWAITING_PAYMENT: StoredStatus[] = ["sent", "viewed", "partially_paid"];

/**
 * "เกินกำหนด" ไม่เก็บในฐานข้อมูล คำนวณจากวันครบกำหนดเทียบกับวันนี้ (เวลาไทย)
 * เกินกำหนด = ใบแจ้งหนี้ที่ยังรอเงิน และวันนี้เลยวันครบกำหนดแล้ว (ครบกำหนดวันนี้ยังไม่นับว่าเกิน)
 */
export function displayStatus(
  doc: { type: DocumentType; status: StoredStatus; due_date: string | null },
  todayIso: string,
): DisplayStatus {
  if (doc.type === "invoice" && AWAITING_PAYMENT.includes(doc.status) && doc.due_date && doc.due_date < todayIso) {
    return "overdue";
  }
  return doc.status;
}

/** แก้ไขเอกสารได้เมื่อยังไม่มีการรับเงินและไม่ถูกยกเลิก */
export function isEditable(status: StoredStatus): boolean {
  return status === "draft" || status === "sent" || status === "viewed";
}

/** ยอดค้างของเอกสาร: เฉพาะใบแจ้งหนี้ที่ส่งแล้วและยังไม่จ่ายครบ */
export function outstandingSatang(
  doc: { type: DocumentType; status: StoredStatus; amount_due_satang: number },
  paidSatang: number,
): number {
  if (doc.type !== "invoice" || !AWAITING_PAYMENT.includes(doc.status)) return 0;
  return Math.max(0, doc.amount_due_satang - paidSatang);
}

/** จำนวนวันที่เกินกำหนด */
export function daysOverdue(dueDate: string, todayIso: string): number {
  const ms = Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`);
  return Math.max(0, Math.round(ms / 86_400_000));
}
