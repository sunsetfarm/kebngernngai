import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PLANS } from "@/config/plans";
import { billingNotice, daysUntilExpiry, effectivePlanId, extendPrepaid } from "./plan";
import { assertStripeKeyAllowed } from "./keys";

const now = new Date("2026-12-02T03:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

describe("effectivePlanId", () => {
  it("Pro ที่ยังไม่หมดอายุ = pro, หมดแล้ว/ไม่มีวันหมดอายุ = free", () => {
    expect(effectivePlanId({ plan: "pro", status: "active", plan_expires_at: inDays(3) }, now)).toBe("pro");
    expect(effectivePlanId({ plan: "pro", status: "active", plan_expires_at: inDays(-1) }, now)).toBe("free");
    expect(effectivePlanId({ plan: "pro", status: "active", plan_expires_at: null }, now)).toBe("free");
    expect(effectivePlanId({ plan: "free", status: "active", plan_expires_at: inDays(30) }, now)).toBe("free");
    expect(effectivePlanId(null, now)).toBe("free");
  });
  it("นับวันคงเหลือ", () => {
    expect(daysUntilExpiry({ plan: "pro", status: "active", plan_expires_at: inDays(6.5) }, now)).toBe(7);
  });
});

describe("billingNotice", () => {
  it("พร้อมเพย์ใกล้หมด 7 วัน -> เตือนให้สแกนจ่ายเอง", () => {
    expect(billingNotice({ plan: "pro", status: "active", plan_expires_at: inDays(7), payment_method: "promptpay" }, now)).toEqual({
      kind: "expiring",
      days: 7,
      renewManually: true,
    });
  });
  it("บัตรที่ต่ออายุอัตโนมัติ ไม่เตือนใกล้หมด", () => {
    expect(billingNotice({ plan: "pro", status: "active", plan_expires_at: inDays(1), payment_method: "card" }, now)).toBeNull();
  });
  it("บัตรที่กดยกเลิกไว้ เตือนใกล้หมด", () => {
    expect(
      billingNotice({ plan: "pro", status: "active", plan_expires_at: inDays(1), payment_method: "card", cancel_at_period_end: true }, now),
    ).toMatchObject({ kind: "expiring", days: 1, renewManually: false });
  });
  it("ตัดบัตรไม่สำเร็จ", () => {
    expect(billingNotice({ plan: "pro", status: "past_due", plan_expires_at: inDays(20), payment_method: "card" }, now)).toEqual({
      kind: "payment_failed",
    });
  });
  it("เพิ่งหมดอายุ", () => {
    expect(billingNotice({ plan: "pro", status: "active", plan_expires_at: inDays(-2), payment_method: "promptpay" }, now)).toEqual({ kind: "expired" });
    expect(billingNotice({ plan: "pro", status: "active", plan_expires_at: inDays(-30), payment_method: "promptpay" }, now)).toBeNull();
  });
});

describe("extendPrepaid", () => {
  it("ต่อจากวันหมดอายุเดิมถ้ายังไม่หมด", () => {
    expect(extendPrepaid(inDays(10), now, "year").toISOString()).toBe(new Date(Date.parse(inDays(10)) + 365 * 86_400_000).toISOString());
  });
  it("หมดแล้วเริ่มนับจากวันนี้", () => {
    expect(extendPrepaid(inDays(-10), now, "year").toISOString()).toBe("2027-12-02T03:00:00.000Z");
  });
});

describe("Stripe key guard", () => {
  it("รับเฉพาะ test key", () => {
    expect(() => assertStripeKeyAllowed("sk_test_123", false)).not.toThrow();
    expect(() => assertStripeKeyAllowed("sk_live_123", false)).toThrow(/live/);
    expect(() => assertStripeKeyAllowed("pk_test_123", false)).toThrow();
  });
});

describe("ขีดจำกัดในฐานข้อมูลตรงกับ config", () => {
  it("free_plan_limit() ใน migration ใช้ตัวเลขเดียวกับ src/config/plans.ts", () => {
    const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/20261202000007_billing_phase5.sql"), "utf8");
    expect(sql).toContain(`when 'documents_per_month' then ${PLANS.free.limits.documentsPerMonth}`);
    expect(sql).toContain(`when 'customers' then ${PLANS.free.limits.customers}`);
  });
});
