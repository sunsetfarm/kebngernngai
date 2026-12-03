export const DOCUMENT_TYPES = ["quotation", "invoice", "receipt"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const STORED_STATUSES = ["draft", "sent", "viewed", "partially_paid", "paid", "cancelled"] as const;
export type StoredStatus = (typeof STORED_STATUSES)[number];
/** สถานะที่แสดงผล: เพิ่ม "overdue" ที่คำนวณจากวันครบกำหนด */
export type DisplayStatus = StoredStatus | "overdue";

export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  quotation: "ใบเสนอราคา",
  invoice: "ใบแจ้งหนี้",
  receipt: "ใบเสร็จรับเงิน",
};

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  draft: "ร่าง",
  sent: "ส่งแล้ว",
  viewed: "ลูกค้าเปิดดูแล้ว",
  partially_paid: "จ่ายบางส่วน",
  paid: "จ่ายแล้ว",
  overdue: "เกินกำหนด",
  cancelled: "ยกเลิก",
};

/** แปลงต่อได้: ใบเสนอราคา -> ใบแจ้งหนี้ -> ใบเสร็จ */
export const NEXT_TYPE: Record<DocumentType, DocumentType | null> = {
  quotation: "invoice",
  invoice: "receipt",
  receipt: null,
};
