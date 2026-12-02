import { getPlan, type PlanConfig, type PlanId } from "@/config/plans";

/** แถวในตาราง subscriptions (ส่วนที่ใช้ตัดสินแพ็กเกจ) */
export interface SubscriptionState {
  plan: string;
  status: string;
  plan_expires_at: string | null;
  current_period_end?: string | null;
  billing_interval?: string | null;
  payment_method?: "card" | "promptpay" | null;
  cancel_at_period_end?: boolean;
  last_payment_failed_at?: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
}

/** แพ็กเกจที่ใช้ได้จริงตอนนี้: Pro ต้องยังไม่หมดอายุ (ตรงกับ business_is_pro() ในฐานข้อมูล) */
export function effectivePlanId(sub: SubscriptionState | null | undefined, now: Date = new Date()): PlanId {
  if (!sub || sub.plan !== "pro" || !sub.plan_expires_at) return "free";
  return Date.parse(sub.plan_expires_at) > now.getTime() ? "pro" : "free";
}

export function effectivePlan(sub: SubscriptionState | null | undefined, now: Date = new Date()): PlanConfig {
  return getPlan(effectivePlanId(sub, now));
}

/** จำนวนวันที่เหลือก่อน Pro หมดอายุ (ปัดขึ้น) หรือ null ถ้าไม่ใช่ Pro */
export function daysUntilExpiry(sub: SubscriptionState | null | undefined, now: Date = new Date()): number | null {
  if (effectivePlanId(sub, now) !== "pro") return null;
  return Math.ceil((Date.parse(sub!.plan_expires_at!) - now.getTime()) / 86_400_000);
}

export type BillingNotice =
  | { kind: "payment_failed" }
  | { kind: "expiring"; days: number; renewManually: boolean }
  | { kind: "expired" };

/**
 * แจ้งเตือนในแอป: ตัดบัตรไม่สำเร็จ / ใกล้หมดอายุ (7 วัน และ 1 วัน) / เพิ่งหมดอายุ
 * บัตรที่ตั้งต่ออายุอัตโนมัติไว้ ไม่ต้องเตือนว่าใกล้หมดอายุ
 */
export function billingNotice(sub: SubscriptionState | null | undefined, now: Date = new Date()): BillingNotice | null {
  if (!sub) return null;
  if (sub.status === "past_due" || (sub.last_payment_failed_at && effectivePlanId(sub, now) === "pro" && sub.payment_method === "card")) {
    return { kind: "payment_failed" };
  }
  const days = daysUntilExpiry(sub, now);
  if (days !== null) {
    const autoRenews = sub.payment_method === "card" && !sub.cancel_at_period_end && sub.status === "active";
    if (!autoRenews && days <= 7) return { kind: "expiring", days, renewManually: sub.payment_method === "promptpay" };
    return null;
  }
  // หมดอายุภายใน 14 วันที่ผ่านมา: บอกว่ากลับเป็นแพ็กเกจฟรีแล้ว ข้อมูลยังอยู่ครบ
  if (sub.plan === "pro" && sub.plan_expires_at) {
    const since = now.getTime() - Date.parse(sub.plan_expires_at);
    if (since >= 0 && since < 14 * 86_400_000) return { kind: "expired" };
  }
  return null;
}

/** วันหมดอายุใหม่เมื่อจ่ายล่วงหน้าด้วยพร้อมเพย์: ต่อจากวันหมดอายุเดิมถ้ายังไม่หมด */
export function extendPrepaid(currentExpiresAt: string | null, now: Date, interval: "month" | "year"): Date {
  const base = currentExpiresAt && Date.parse(currentExpiresAt) > now.getTime() ? new Date(currentExpiresAt) : now;
  const next = new Date(base);
  if (interval === "year") next.setUTCFullYear(next.getUTCFullYear() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
}
