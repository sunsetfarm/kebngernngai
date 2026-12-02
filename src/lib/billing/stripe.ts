import "server-only";
import Stripe from "stripe";
import { assertStripeKeyAllowed } from "./keys";

let client: Stripe | null = null;

/** ตั้งค่า Stripe ครบหรือยัง (ยังไม่ตั้ง = ปิดปุ่มอัปเกรดไว้ ไม่ให้แอปพัง) */
export function isBillingConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("ไม่ได้ตั้งค่า STRIPE_SECRET_KEY");
  assertStripeKeyAllowed(key, process.env.STRIPE_ALLOW_LIVE === "true");
  client = new Stripe(key, { appInfo: { name: "kebngernngai" } });
  return client;
}

export function isTestMode(): boolean {
  return !!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") || !!process.env.STRIPE_SECRET_KEY?.startsWith("rk_test_");
}
