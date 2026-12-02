/**
 * อัตราภาษีที่ใช้คำนวณ (มาจากสเปกของเจ้าของระบบ)
 * ห้ามแก้เองโดยไม่ได้ตรวจกับประกาศของกรมสรรพากร
 * TODO(เจ้าของระบบตรวจ): ฐานคำนวณ VAT และหัก ณ ที่จ่าย (ดู DECISIONS.md หัวข้อเฟส 2)
 */

/** VAT 7% เก็บเป็น basis point (1 bp = 0.01%) */
export const VAT_RATE_BP = 700;

/** อัตราหัก ณ ที่จ่ายที่รองรับ (basis point): ไม่มี / 1% / 3% */
export const WITHHOLDING_RATES_BP = [0, 100, 300] as const;
export type WithholdingRateBp = (typeof WITHHOLDING_RATES_BP)[number];

export type VatMode = "none" | "exclusive" | "inclusive";
