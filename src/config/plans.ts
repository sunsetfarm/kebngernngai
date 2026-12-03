/**
 * แพ็กเกจและขีดจำกัด เก็บไว้ที่ไฟล์นี้ไฟล์เดียว
 * ราคาเป็น "สตางค์" (integer) เสมอ
 *
 * ตัวเลขทั้งหมดมาจากสเปกของเจ้าของระบบ (prompt ข้อ 6)
 * ฝั่ง server ต้องอ่านขีดจำกัดจากไฟล์นี้เท่านั้น (ห้ามเชื่อค่าจาก client)
 */
export type PlanId = "free" | "pro";

export interface PlanLimits {
  /** จำนวนเอกสารต่อเดือน (null = ไม่จำกัด) */
  documentsPerMonth: number | null;
  /** จำนวนลูกค้าทั้งหมด (null = ไม่จำกัด) */
  customers: number | null;
  pdfWatermark: boolean;
  customBranding: boolean;
  taxReport: boolean;
  autoReminders: boolean;
  /** ร้านในไบโอ: จำนวนสินค้าในร้าน (null = ไม่จำกัด) ใช้ตั้งแต่เฟส 8 */
  storeProducts: number | null;
  /** ใช้ธีมร้านได้ทุกแบบ (ฟรีใช้ได้เฉพาะธีมพื้นฐาน) */
  storeAllThemes: boolean;
  /** ซ่อนป้าย "สร้างร้านด้วย เก็บเงินง่าย" ท้ายร้านได้ */
  storeHideBadge: boolean;
  /** สถิติร้านแบบเต็ม (ฟรีเห็นแบบพื้นฐาน) เฟส 10 */
  storeFullStats: boolean;
  /** โปรแกรมแนะนำเพื่อน เฟส 11 */
  storeReferrals: boolean;
  /** ยอดเศษสตางค์เฉพาะออเดอร์ เฟส 9 */
  storeUniqueSatang: boolean;
  /** ส่งออกออเดอร์เป็น CSV เฟส 10 */
  storeOrderCsv: boolean;
}

export interface PlanConfig {
  id: PlanId;
  name: string;
  priceMonthlySatang: number;
  priceYearlySatang: number;
  limits: PlanLimits;
}

export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: "free",
    name: "ฟรี",
    priceMonthlySatang: 0,
    priceYearlySatang: 0,
    limits: {
      documentsPerMonth: 10,
      customers: 20,
      pdfWatermark: true,
      customBranding: false,
      taxReport: false,
      autoReminders: false,
      storeProducts: 3,
      storeAllThemes: false,
      storeHideBadge: false,
      storeFullStats: false,
      storeReferrals: false,
      storeUniqueSatang: false,
      storeOrderCsv: false,
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceMonthlySatang: 149_00,
    priceYearlySatang: 1_290_00,
    limits: {
      documentsPerMonth: null,
      customers: null,
      pdfWatermark: false,
      customBranding: true,
      taxReport: true,
      autoReminders: true,
      storeProducts: null,
      storeAllThemes: true,
      storeHideBadge: true,
      storeFullStats: true,
      storeReferrals: true,
      storeUniqueSatang: true,
      storeOrderCsv: true,
    },
  },
};

export const DEFAULT_PLAN: PlanId = "free";

/** ข้อความเมื่อใช้ครบโควตาแพ็กเกจฟรี */
export const QUOTA_MESSAGE = {
  documents: `แพ็กเกจฟรีสร้างเอกสารได้ ${PLANS.free.limits.documentsPerMonth} ฉบับต่อเดือน เดือนนี้ครบแล้ว อัปเกรดเป็น Pro เพื่อสร้างได้ไม่จำกัด`,
  customers: `แพ็กเกจฟรีเพิ่มลูกค้าได้ ${PLANS.free.limits.customers} ราย ครบแล้ว อัปเกรดเป็น Pro เพื่อเพิ่มได้ไม่จำกัด`,
} as const;

export function getPlan(id: string | null | undefined): PlanConfig {
  return id === "pro" ? PLANS.pro : PLANS.free;
}
