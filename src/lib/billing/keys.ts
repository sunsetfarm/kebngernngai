/**
 * กันใช้ live key โดยไม่ตั้งใจ: ช่วงพัฒนาอนุญาตเฉพาะ sk_test_ / pk_test_
 * จะใช้ live ได้ต้องตั้ง STRIPE_ALLOW_LIVE=true เอง (หลังทดสอบครบตามสเปก)
 */
export function assertStripeKeyAllowed(key: string, allowLive: boolean): void {
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return;
  if ((key.startsWith("sk_live_") || key.startsWith("rk_live_")) && allowLive) return;
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) {
    throw new Error("ปฏิเสธ Stripe live key: ช่วงพัฒนาใช้ได้เฉพาะ test key (sk_test_...)");
  }
  throw new Error("รูปแบบ STRIPE_SECRET_KEY ไม่ถูกต้อง");
}
