import { describe, expect, it } from "vitest";
import { calculateTotals, lineAmountSatang, parseQuantityMilli, TotalsError, type TotalsInput } from "./totals";

const base: TotalsInput = {
  items: [{ quantity: "1", unitPriceSatang: 100_000 }],
  discountSatang: 0,
  shippingSatang: 0,
  vatMode: "none",
  withholdingRateBp: 0,
};

describe("parseQuantityMilli", () => {
  it.each([
    ["1", 1000],
    ["1.5", 1500],
    ["0.25", 250],
    ["0.001", 1],
    ["1,000", 1_000_000],
  ])("%s -> %i", (q, expected) => expect(parseQuantityMilli(q)).toBe(expected));

  it.each(["0", "-1", "1.2345", "abc", ""])("ปฏิเสธ %s", (q) => expect(parseQuantityMilli(q)).toBeNull());
});

describe("lineAmountSatang", () => {
  it("คูณจำนวนเต็ม", () => expect(lineAmountSatang("5", 25_000)).toBe(125_000));
  it("จำนวนทศนิยม", () => expect(lineAmountSatang("1.5", 9_999)).toBe(14_999)); // 14998.5 -> ปัดขึ้น
  it("ปัดลงเมื่อต่ำกว่าครึ่งสตางค์", () => expect(lineAmountSatang("0.333", 100)).toBe(33)); // 33.3
  it("ปัดขึ้นเมื่อครึ่งสตางค์พอดี", () => expect(lineAmountSatang("0.5", 1)).toBe(1)); // 0.5
  it("ไม่มีปัญหา float (0.1 × 3)", () => expect(lineAmountSatang("3", 10)).toBe(30));
});

describe("calculateTotals: ไม่มีภาษี", () => {
  it("รวมรายการ ส่วนลด ค่าจัดส่ง", () => {
    const t = calculateTotals({
      ...base,
      items: [
        { quantity: "2", unitPriceSatang: 15_000 },
        { quantity: "1", unitPriceSatang: 5_050 },
      ],
      discountSatang: 2_000,
      shippingSatang: 5_000,
    });
    expect(t.subtotalSatang).toBe(35_050);
    expect(t.baseSatang).toBe(38_050);
    expect(t.vatSatang).toBe(0);
    expect(t.totalSatang).toBe(38_050);
    expect(t.netPayableSatang).toBe(38_050);
  });
});

describe("calculateTotals: VAT 7% แยกนอก (exclusive)", () => {
  it("1,000.00 + VAT 70.00 = 1,070.00", () => {
    const t = calculateTotals({ ...base, vatMode: "exclusive" });
    expect(t.vatSatang).toBe(7_000);
    expect(t.totalSatang).toBe(107_000);
    expect(t.preVatSatang).toBe(100_000);
  });
  it("ปัดเศษสตางค์: 0.15 × 7% = 0.0105 -> 0.01", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 15 }], vatMode: "exclusive" });
    expect(t.vatSatang).toBe(1);
    expect(t.totalSatang).toBe(16);
  });
  it("ปัดครึ่งขึ้น: 0.50 × 7% = 0.035 -> 0.04", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 50 }], vatMode: "exclusive" });
    expect(t.vatSatang).toBe(4);
  });
});

describe("calculateTotals: VAT 7% รวมใน (inclusive)", () => {
  it("1,070.00 รวม VAT -> VAT 70.00 ก่อน VAT 1,000.00", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 107_000 }], vatMode: "inclusive" });
    expect(t.totalSatang).toBe(107_000);
    expect(t.vatSatang).toBe(7_000);
    expect(t.preVatSatang).toBe(100_000);
  });
  it("ปัดเศษ: 100.00 รวม VAT -> VAT 6.54 (6.5420...)", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 10_000 }], vatMode: "inclusive" });
    expect(t.vatSatang).toBe(654);
    expect(t.preVatSatang).toBe(9_346);
    expect(t.preVatSatang + t.vatSatang).toBe(t.totalSatang);
  });
});

describe("calculateTotals: หัก ณ ที่จ่าย", () => {
  it("3% ไม่มี VAT: 10,000 -> หัก 300 สุทธิ 9,700", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 1_000_000 }], withholdingRateBp: 300 });
    expect(t.withholdingSatang).toBe(30_000);
    expect(t.netPayableSatang).toBe(970_000);
  });
  it("3% คิดจากยอดก่อน VAT: 10,000 + VAT 700 -> หัก 300 สุทธิ 10,400", () => {
    const t = calculateTotals({
      ...base,
      items: [{ quantity: "1", unitPriceSatang: 1_000_000 }],
      vatMode: "exclusive",
      withholdingRateBp: 300,
    });
    expect(t.totalSatang).toBe(1_070_000);
    expect(t.withholdingSatang).toBe(30_000);
    expect(t.netPayableSatang).toBe(1_040_000);
  });
  it("1% ปัดเศษ: 333.33 -> หัก 3.33", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 33_333 }], withholdingRateBp: 100 });
    expect(t.withholdingSatang).toBe(333);
    expect(t.netPayableSatang).toBe(33_000);
  });
  it("1% ปัดครึ่งขึ้น: 0.50 -> 0.005 -> 0.01", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: 50 }], withholdingRateBp: 100 });
    expect(t.withholdingSatang).toBe(1);
  });
  it("รวม VAT ในราคา + หัก 3%", () => {
    const t = calculateTotals({
      ...base,
      items: [{ quantity: "1", unitPriceSatang: 107_000 }],
      vatMode: "inclusive",
      withholdingRateBp: 300,
    });
    expect(t.preVatSatang).toBe(100_000);
    expect(t.withholdingSatang).toBe(3_000);
    expect(t.netPayableSatang).toBe(104_000);
  });
});

describe("calculateTotals: ข้อมูลผิด", () => {
  it("ไม่มีรายการ", () => expect(() => calculateTotals({ ...base, items: [] })).toThrow(TotalsError));
  it("ส่วนลดเกินยอด", () => expect(() => calculateTotals({ ...base, discountSatang: 100_001 })).toThrow(TotalsError));
  it("ราคาติดลบ", () =>
    expect(() => calculateTotals({ ...base, items: [{ quantity: "1", unitPriceSatang: -1 }] })).toThrow(TotalsError));
  it("ค่าจัดส่งเป็นทศนิยม", () => expect(() => calculateTotals({ ...base, shippingSatang: 1.5 })).toThrow(TotalsError));
  it("อัตราหักที่ไม่รองรับ", () =>
    expect(() => calculateTotals({ ...base, withholdingRateBp: 500 as never })).toThrow(TotalsError));
  it("ยอดใหญ่เกิน", () =>
    expect(() =>
      calculateTotals({ ...base, items: [{ quantity: "999999999", unitPriceSatang: Number.MAX_SAFE_INTEGER }] }),
    ).toThrow(TotalsError));
});

describe("ความสอดคล้อง", () => {
  it("total = preVat + vat และ net = total - withholding เสมอ", () => {
    for (let price = 1; price < 5_000; price += 37) {
      for (const vatMode of ["none", "exclusive", "inclusive"] as const) {
        for (const withholdingRateBp of [0, 100, 300] as const) {
          const t = calculateTotals({ ...base, items: [{ quantity: "1.333", unitPriceSatang: price }], vatMode, withholdingRateBp });
          expect(t.preVatSatang + t.vatSatang).toBe(t.totalSatang);
          expect(t.totalSatang - t.withholdingSatang).toBe(t.netPayableSatang);
          expect(t.netPayableSatang).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});
