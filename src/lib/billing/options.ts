import { PLANS } from "@/config/plans";

/**
 * ตัวเลือกการจ่ายค่า Pro (ราคามาจาก src/config/plans.ts ที่เดียว)
 * พร้อมเพย์ตัดซ้ำอัตโนมัติไม่ได้: เป็นการจ่ายล่วงหน้าครั้งเดียว ต้องสแกนเองทุกรอบ
 */
export const CHECKOUT_OPTIONS = {
  card_monthly: {
    method: "card",
    interval: "month",
    amountSatang: PLANS.pro.priceMonthlySatang,
    label: "บัตรเครดิต/เดบิต รายเดือน",
    detail: "ตัดบัตรอัตโนมัติทุกเดือน ยกเลิกได้ทุกเมื่อ",
  },
  card_yearly: {
    method: "card",
    interval: "year",
    amountSatang: PLANS.pro.priceYearlySatang,
    label: "บัตรเครดิต/เดบิต รายปี",
    detail: "ตัดบัตรอัตโนมัติปีละครั้ง ยกเลิกได้ทุกเมื่อ",
  },
  promptpay_yearly: {
    method: "promptpay",
    interval: "year",
    amountSatang: PLANS.pro.priceYearlySatang,
    label: "พร้อมเพย์ จ่ายล่วงหน้า 1 ปี",
    detail: "สแกนจ่ายครั้งเดียว ใช้ได้ 1 ปี ไม่มีการตัดเงินซ้ำ ครบปีต้องสแกนจ่ายเองอีกครั้ง (เราจะเตือนล่วงหน้า)",
  },
} as const;

export type CheckoutOption = keyof typeof CHECKOUT_OPTIONS;

export function isCheckoutOption(v: unknown): v is CheckoutOption {
  return typeof v === "string" && v in CHECKOUT_OPTIONS;
}
