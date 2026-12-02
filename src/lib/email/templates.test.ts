import { describe, expect, it } from "vitest";
import { expiringEmail, expiryReminderFor, paymentFailedEmail, slipSubmittedEmail } from "./templates";

const now = new Date("2026-12-02T02:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

describe("email templates", () => {
  it("สลิป: มียอด เลขเอกสาร ลิงก์", () => {
    const e = slipSubmittedEmail({ businessName: "ร้านเอ", documentNumber: "INV-2569-0001", amountSatang: 50000, url: "https://x/documents/1" });
    expect(e.subject).toContain("฿500.00");
    expect(e.text).toContain("INV-2569-0001");
    expect(e.text).toContain("https://x/documents/1");
  });
  it("พร้อมเพย์ใกล้หมด: บอกให้สแกนจ่ายเอง ไม่พูดว่าตัดอัตโนมัติ", () => {
    const e = expiringEmail({ businessName: "ร้านเอ", days: 7, expiresAt: inDays(7), renewManually: true, url: "https://x" });
    expect(e.text).toContain("ไม่มีการตัดเงินอัตโนมัติ");
    expect(e.text).toContain("สแกนจ่าย");
    expect(e.subject).toContain("7 วัน");
  });
  it("จ่ายไม่สำเร็จ", () => {
    expect(paymentFailedEmail({ businessName: "ร้านเอ", url: "https://x" }).subject).toContain("ไม่สำเร็จ");
  });
});

describe("expiryReminderFor", () => {
  const pp = { plan: "pro", status: "active", payment_method: "promptpay" };
  it("เตือน 7 วัน และ 1 วัน", () => {
    expect(expiryReminderFor({ ...pp, plan_expires_at: inDays(6.5) }, now)?.kind).toBe("expiring_7");
    expect(expiryReminderFor({ ...pp, plan_expires_at: inDays(0.5) }, now)?.kind).toBe("expiring_1");
    expect(expiryReminderFor({ ...pp, plan_expires_at: inDays(20) }, now)).toBeNull();
  });
  it("บัตรที่ต่ออายุอัตโนมัติไม่เตือนใกล้หมด", () => {
    expect(expiryReminderFor({ plan: "pro", status: "active", payment_method: "card", plan_expires_at: inDays(1) }, now)).toBeNull();
  });
  it("หมดอายุภายใน 2 วันที่ผ่านมา = แจ้งหมดอายุ", () => {
    expect(expiryReminderFor({ ...pp, plan_expires_at: inDays(-1) }, now)?.kind).toBe("expired");
    expect(expiryReminderFor({ ...pp, plan_expires_at: inDays(-5) }, now)).toBeNull();
  });
});
