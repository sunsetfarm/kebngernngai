import { describe, expect, it } from "vitest";
import { daysOverdue, displayStatus, isEditable, outstandingSatang } from "./status";

const today = "2026-12-02";

describe("displayStatus", () => {
  it("ใบแจ้งหนี้ส่งแล้วเลยกำหนด = เกินกำหนด", () => {
    expect(displayStatus({ type: "invoice", status: "sent", due_date: "2026-12-01" }, today)).toBe("overdue");
    expect(displayStatus({ type: "invoice", status: "partially_paid", due_date: "2026-11-01" }, today)).toBe("overdue");
  });
  it("ครบกำหนดวันนี้ยังไม่เกิน", () => {
    expect(displayStatus({ type: "invoice", status: "sent", due_date: today }, today)).toBe("sent");
  });
  it("ร่าง จ่ายแล้ว ยกเลิก ไม่นับเกินกำหนด", () => {
    for (const status of ["draft", "paid", "cancelled"] as const) {
      expect(displayStatus({ type: "invoice", status, due_date: "2026-01-01" }, today)).toBe(status);
    }
  });
  it("ใบเสนอราคาไม่มีเกินกำหนด", () => {
    expect(displayStatus({ type: "quotation", status: "sent", due_date: "2026-01-01" }, today)).toBe("sent");
  });
  it("ไม่มีวันครบกำหนด ไม่เกิน", () => {
    expect(displayStatus({ type: "invoice", status: "sent", due_date: null }, today)).toBe("sent");
  });
});

describe("outstandingSatang", () => {
  it("หักยอดที่จ่ายแล้ว", () => {
    expect(outstandingSatang({ type: "invoice", status: "partially_paid", amount_due_satang: 1000 }, 400)).toBe(600);
  });
  it("ร่างหรือใบเสนอราคาไม่นับเป็นยอดค้าง", () => {
    expect(outstandingSatang({ type: "invoice", status: "draft", amount_due_satang: 1000 }, 0)).toBe(0);
    expect(outstandingSatang({ type: "quotation", status: "sent", amount_due_satang: 1000 }, 0)).toBe(0);
  });
  it("จ่ายเกินไม่ติดลบ", () => {
    expect(outstandingSatang({ type: "invoice", status: "sent", amount_due_satang: 1000 }, 2000)).toBe(0);
  });
});

it("isEditable", () => {
  expect(isEditable("draft")).toBe(true);
  expect(isEditable("paid")).toBe(false);
  expect(isEditable("cancelled")).toBe(false);
});

it("daysOverdue", () => {
  expect(daysOverdue("2026-11-27", today)).toBe(5);
  expect(daysOverdue("2026-12-05", today)).toBe(0);
});
