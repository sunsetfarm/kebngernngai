import { describe, expect, it } from "vitest";
import { describeAudit } from "./audit";

describe("describeAudit", () => {
  it("ข้อความภาษาไทยพร้อมผู้ทำ", () => {
    expect(describeAudit({ actor_type: "owner", action: "status_changed", details: { from: "sent", to: "paid" } })).toBe(
      'สถานะเปลี่ยนเป็น "จ่ายแล้ว" (โดยคุณ)',
    );
    expect(describeAudit({ actor_type: "customer", action: "slip_submitted", details: { amount_satang: 125000 } })).toBe(
      "ลูกค้าส่งสลิป ฿1,250.00",
    );
    expect(describeAudit({ actor_type: "system", action: "weird", details: {} })).toBe("ระบบ: weird");
  });
});
