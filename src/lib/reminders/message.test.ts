import { describe, expect, it } from "vitest";
import { buildReminder, REMINDER_TONES, type ReminderInput } from "./message";

const base: ReminderInput = {
  tone: "polite",
  particle: "ค่ะ",
  businessName: "ร้านมะลิ",
  customerName: "สมชาย",
  documentNumber: "INV-2569-0007",
  outstandingSatang: 125050,
  dueDate: "2026-11-25",
  today: "2026-12-02",
  payUrl: "https://example.com/p/abc",
};

describe("buildReminder", () => {
  it.each(REMINDER_TONES)("โทน %s มีลิงก์ ยอดค้าง เลขเอกสาร และชื่อลูกค้า", (tone) => {
    const m = buildReminder({ ...base, tone });
    expect(m).toContain("https://example.com/p/abc");
    expect(m).toContain("฿1,250.50");
    expect(m).toContain("INV-2569-0007");
    expect(m).toContain("คุณสมชาย");
    expect(m).toContain("7 วัน");
    expect(m).not.toMatch(/ดำเนินคดี|ทนาย|ค่าปรับ|ดอกเบี้ย/);
  });

  it("เลือกครับได้ และไม่มีคำว่าค่ะปน", () => {
    for (const tone of REMINDER_TONES) {
      const m = buildReminder({ ...base, tone, particle: "ครับ" });
      expect(m).toContain("ครับ");
      expect(m).not.toMatch(/ค่ะ|คะ/);
    }
  });

  it("ยังไม่ถึงกำหนด ไม่พูดว่าเลยกำหนด", () => {
    const m = buildReminder({ ...base, dueDate: "2026-12-10" });
    expect(m).not.toContain("เลย");
    expect(m).toContain("ครบกำหนดชำระวันที่");
  });

  it("ไม่มีชื่อลูกค้า ใช้ 'คุณลูกค้า' และไม่ซ้อน 'คุณคุณ'", () => {
    expect(buildReminder({ ...base, customerName: null })).toContain("คุณลูกค้า");
    expect(buildReminder({ ...base, customerName: "คุณสมศรี" })).not.toContain("คุณคุณ");
  });
});
