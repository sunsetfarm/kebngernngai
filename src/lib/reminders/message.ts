import { formatBaht } from "@/lib/money";
import { formatThaiDate } from "@/lib/date-th";
import { daysOverdue } from "@/lib/documents/status";

export const REMINDER_TONES = ["friendly", "polite", "firm"] as const;
export type ReminderTone = (typeof REMINDER_TONES)[number];

export const TONE_LABEL: Record<ReminderTone, string> = {
  friendly: "เป็นกันเอง",
  polite: "สุภาพ",
  firm: "จริงจัง",
};

export const PARTICLES = ["ค่ะ", "ครับ"] as const;
export type Particle = (typeof PARTICLES)[number];

export interface ReminderInput {
  tone: ReminderTone;
  particle: Particle;
  businessName: string;
  customerName: string | null;
  documentNumber: string;
  outstandingSatang: number;
  dueDate: string | null;
  today: string;
  payUrl: string;
}

/** "นะคะ" / "นะครับ" */
function na(p: Particle) {
  return p === "ค่ะ" ? "นะคะ" : "นะครับ";
}

/**
 * ข้อความทวงเงินสำหรับคัดลอกไปวางใน LINE
 * ทุกโทนสุภาพ ไม่ข่มขู่ ไม่อ้างกฎหมาย/ค่าปรับ และมีลิงก์จ่าย + ยอดค้างเสมอ
 */
export function buildReminder(i: ReminderInput): string {
  const p = i.particle;
  const name = i.customerName?.trim() ? `คุณ${i.customerName.trim().replace(/^คุณ\s*/, "")}` : "คุณลูกค้า";
  const amount = formatBaht(i.outstandingSatang);
  const late = i.dueDate && i.dueDate < i.today ? daysOverdue(i.dueDate, i.today) : 0;
  const due = i.dueDate ? formatThaiDate(i.dueDate) : null;

  switch (i.tone) {
    case "friendly": {
      const when = late
        ? `ซึ่งเลยวันครบกำหนด (${due}) มา ${late} วันแล้ว`
        : due
          ? `ครบกำหนดวันที่ ${due}`
          : "";
      return [
        `สวัสดี${p} ${name} 😊`,
        `${i.businessName} ขอแจ้งยอดใบแจ้งหนี้ ${i.documentNumber} ค้างอยู่ ${amount} ${when}`.trim() + ` ${na(p)}`,
        `สะดวกเมื่อไรสแกน QR จ่ายผ่านลิงก์นี้ได้เลย${p} 👇`,
        i.payUrl,
        `ถ้าจ่ายแล้วแนบสลิปในลิงก์ได้เลย ขอบคุณมาก${p} 🙏`,
      ].join("\n");
    }
    case "polite": {
      const when = late
        ? `ครบกำหนดชำระเมื่อวันที่ ${due} (เลยกำหนดมา ${late} วัน)`
        : due
          ? `ครบกำหนดชำระวันที่ ${due}`
          : null;
      return [
        `เรียน ${name}`,
        `${i.businessName} ขออนุญาตแจ้งเตือนใบแจ้งหนี้เลขที่ ${i.documentNumber}`,
        `ยอดค้างชำระ ${amount}${when ? `\n${when}` : ""}`,
        `ดูรายละเอียดและชำระผ่าน QR พร้อมเพย์ได้ที่`,
        i.payUrl,
        `หากชำระเรียบร้อยแล้ว ต้องขออภัยมา ณ ที่นี้ และขอบคุณ${p}`,
      ].join("\n");
    }
    case "firm": {
      const when = late
        ? `ซึ่งเลยกำหนดชำระมาแล้ว ${late} วัน (ครบกำหนด ${due})`
        : due
          ? `ครบกำหนดชำระวันที่ ${due}`
          : null;
      return [
        `เรียน ${name}`,
        `ใบแจ้งหนี้เลขที่ ${i.documentNumber} ยอดค้างชำระ ${amount}${when ? `\n${when}` : ""}`,
        `รบกวนชำระโดยเร็วที่สุด และแนบสลิปผ่านลิงก์นี้`,
        i.payUrl,
        `หากมีปัญหาเรื่องการชำระ กรุณาติดต่อกลับเพื่อตกลงกัน${p}`,
        i.businessName,
      ].join("\n");
    }
  }
}
