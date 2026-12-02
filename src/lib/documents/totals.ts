import { VAT_RATE_BP, WITHHOLDING_RATES_BP, type VatMode, type WithholdingRateBp } from "@/config/tax";

/**
 * สูตรคำนวณยอดเอกสาร: ใช้จำนวนเต็มทั้งหมด (สตางค์ และจำนวนสินค้าหน่วย 1/1000) ห้ามใช้ float
 * ปัดเศษแบบ "ปัดครึ่งขึ้น" (half-up) ที่หลักสตางค์ ทีละขั้นตามลำดับด้านล่าง
 *
 * ลำดับการคำนวณ
 * 1. ยอดต่อรายการ = round(จำนวน × ราคาต่อหน่วย)
 * 2. รวมรายการ (subtotal) = ผลรวมยอดต่อรายการ
 * 3. ยอดหลังส่วนลด = subtotal - ส่วนลด
 * 4. ยอดก่อนภาษี (base) = ยอดหลังส่วนลด + ค่าจัดส่ง
 * 5. VAT
 *    - none:      vat = 0,                         total = base
 *    - exclusive: vat = round(base × 7/100),       total = base + vat   (ราคาที่กรอกยังไม่รวม VAT)
 *    - inclusive: vat = round(base × 7/107),       total = base         (ราคาที่กรอกรวม VAT แล้ว)
 * 6. ยอดก่อน VAT (preVat) = total - vat
 * 7. หัก ณ ที่จ่าย = round(preVat × อัตรา)   (คิดจากยอดก่อน VAT)
 * 8. ยอดสุทธิที่ต้องโอน = total - หัก ณ ที่จ่าย
 *
 * TODO(เจ้าของระบบตรวจ): ค่าจัดส่งรวมอยู่ในฐาน VAT และฐานหัก ณ ที่จ่าย — ยืนยันกับนักบัญชี
 */

export interface LineInput {
  /** จำนวน เป็นข้อความ รองรับทศนิยมไม่เกิน 3 ตำแหน่ง เช่น "1", "1.5", "0.25" */
  quantity: string;
  unitPriceSatang: number;
}

export interface TotalsInput {
  items: LineInput[];
  discountSatang: number;
  shippingSatang: number;
  vatMode: VatMode;
  withholdingRateBp: WithholdingRateBp;
}

export interface Totals {
  lineAmountsSatang: number[];
  subtotalSatang: number;
  discountSatang: number;
  shippingSatang: number;
  /** ยอดก่อนภาษี = subtotal - ส่วนลด + ค่าจัดส่ง */
  baseSatang: number;
  vatSatang: number;
  /** ยอดก่อน VAT */
  preVatSatang: number;
  /** ยอดรวมทั้งสิ้น (รวม VAT แล้ว) */
  totalSatang: number;
  withholdingSatang: number;
  /** ยอดสุทธิที่ลูกค้าต้องโอน = total - หัก ณ ที่จ่าย */
  netPayableSatang: number;
}

export class TotalsError extends Error {}

const QTY_SCALE = 1000n;

/** "1.5" -> 1500 (หน่วย 1/1000) คืน null ถ้ารูปแบบผิด */
export function parseQuantityMilli(input: string): number | null {
  const m = /^(\d{1,9})(?:\.(\d{1,3}))?$/.exec(input.trim().replace(/,/g, ""));
  if (!m) return null;
  const milli = Number(m[1]) * 1000 + Number((m[2] ?? "").padEnd(3, "0"));
  return milli > 0 ? milli : null;
}

/** หาร a/b แล้วปัดครึ่งขึ้น (สำหรับค่าบวก) ด้วย BigInt */
function divRoundHalfUp(a: bigint, b: bigint): bigint {
  return (a * 2n + b) / (b * 2n);
}

function toSafeNumber(v: bigint): number {
  if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new TotalsError("ยอดเงินสูงเกินกว่าที่ระบบรองรับ");
  return Number(v);
}

function assertNonNegativeSatang(v: number, label: string) {
  if (!Number.isSafeInteger(v) || v < 0) throw new TotalsError(`${label}ต้องเป็นจำนวนเงินที่ไม่ติดลบ`);
}

export function lineAmountSatang(quantity: string, unitPriceSatang: number): number {
  const milli = parseQuantityMilli(quantity);
  if (milli === null) throw new TotalsError("จำนวนต้องมากกว่า 0 และมีทศนิยมไม่เกิน 3 ตำแหน่ง");
  assertNonNegativeSatang(unitPriceSatang, "ราคาต่อหน่วย");
  return toSafeNumber(divRoundHalfUp(BigInt(milli) * BigInt(unitPriceSatang), QTY_SCALE));
}

export function calculateTotals(input: TotalsInput): Totals {
  if (input.items.length === 0) throw new TotalsError("ต้องมีรายการอย่างน้อย 1 รายการ");
  assertNonNegativeSatang(input.discountSatang, "ส่วนลด");
  assertNonNegativeSatang(input.shippingSatang, "ค่าจัดส่ง");
  if (!(WITHHOLDING_RATES_BP as readonly number[]).includes(input.withholdingRateBp)) {
    throw new TotalsError("อัตราหัก ณ ที่จ่ายไม่ถูกต้อง");
  }

  const lineAmountsSatang = input.items.map((i) => lineAmountSatang(i.quantity, i.unitPriceSatang));
  const subtotal = lineAmountsSatang.reduce((s, v) => s + BigInt(v), 0n);
  const discount = BigInt(input.discountSatang);
  if (discount > subtotal) throw new TotalsError("ส่วนลดมากกว่ายอดรวมรายการไม่ได้");
  const base = subtotal - discount + BigInt(input.shippingSatang);

  let vat = 0n;
  let total = base;
  if (input.vatMode === "exclusive") {
    vat = divRoundHalfUp(base * BigInt(VAT_RATE_BP), 10_000n);
    total = base + vat;
  } else if (input.vatMode === "inclusive") {
    vat = divRoundHalfUp(base * BigInt(VAT_RATE_BP), 10_000n + BigInt(VAT_RATE_BP));
    total = base;
  }
  const preVat = total - vat;
  const withholding = divRoundHalfUp(preVat * BigInt(input.withholdingRateBp), 10_000n);

  return {
    lineAmountsSatang,
    subtotalSatang: toSafeNumber(subtotal),
    discountSatang: input.discountSatang,
    shippingSatang: input.shippingSatang,
    baseSatang: toSafeNumber(base),
    vatSatang: toSafeNumber(vat),
    preVatSatang: toSafeNumber(preVat),
    totalSatang: toSafeNumber(total),
    withholdingSatang: toSafeNumber(withholding),
    netPayableSatang: toSafeNumber(total - withholding),
  };
}
