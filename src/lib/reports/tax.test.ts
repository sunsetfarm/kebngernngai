import { describe, expect, it } from "vitest";
import { buildTaxReport, csvCell, toCsv, type TaxDocument } from "./tax";

// ใบแจ้งหนี้ 10,000 + VAT 700 = 10,700 หัก 3% (300) -> ลูกค้าโอน 10,400
const inv: TaxDocument = {
  id: "d1",
  number: "INV-2569-0001",
  customer_name: "บริษัท เอ",
  total_satang: 1_070_000,
  vat_satang: 70_000,
  withholding_satang: 30_000,
  amount_due_satang: 1_040_000,
};

describe("buildTaxReport", () => {
  it("จ่ายครบงวดเดียว: รายได้ก่อนหัก = ยอดรวมเอกสาร", () => {
    const r = buildTaxReport({
      year: 2026,
      documents: [inv],
      payments: [{ id: "p1", document_id: "d1", amount_satang: 1_040_000, paid_at: "2026-03-10T05:00:00Z" }],
      receipts: [],
    });
    expect(r.totals).toMatchObject({ gross_satang: 1_070_000, withholding_satang: 30_000, received_satang: 1_040_000, vat_satang: 70_000, count: 1 });
    expect(r.months[2].gross_satang).toBe(1_070_000);
  });

  it("จ่ายหลายงวด เศษสตางค์รวมแล้วตรงยอดเอกสารพอดี", () => {
    const r = buildTaxReport({
      year: 2026,
      documents: [inv],
      payments: [
        { id: "p1", document_id: "d1", amount_satang: 333_333, paid_at: "2026-01-05T05:00:00Z" },
        { id: "p2", document_id: "d1", amount_satang: 333_333, paid_at: "2026-02-05T05:00:00Z" },
        { id: "p3", document_id: "d1", amount_satang: 373_334, paid_at: "2026-03-05T05:00:00Z" },
      ],
      receipts: [],
    });
    expect(r.totals.withholding_satang).toBe(30_000);
    expect(r.totals.vat_satang).toBe(70_000);
    expect(r.totals.gross_satang).toBe(1_070_000);
    expect(r.lines).toHaveLength(3);
  });

  it("งวดที่รับปีก่อนไม่นับ แต่ใช้คิดยอดสะสม", () => {
    const r = buildTaxReport({
      year: 2026,
      documents: [inv],
      payments: [
        { id: "p1", document_id: "d1", amount_satang: 520_000, paid_at: "2025-12-31T17:30:00Z" }, // 1 ม.ค. 2026 เวลาไทย
        { id: "p0", document_id: "d1", amount_satang: 520_000, paid_at: "2025-12-20T05:00:00Z" },
      ],
      receipts: [],
    });
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0].date).toBe("2026-01-01");
    expect(r.totals.withholding_satang).toBe(15_000);
  });

  it("ใบเสร็จขายสดนับตามวันที่ออก", () => {
    const r = buildTaxReport({
      year: 2026,
      documents: [],
      payments: [],
      receipts: [
        { ...inv, id: "r1", number: "RC-2569-0001", issue_date: "2026-07-01", vat_satang: 0, withholding_satang: 0, total_satang: 50_000, amount_due_satang: 50_000 },
        { ...inv, id: "r2", number: "RC-2568-0009", issue_date: "2025-07-01" },
      ],
    });
    expect(r.months[6]).toMatchObject({ gross_satang: 50_000, received_satang: 50_000, count: 1 });
    expect(r.totals.count).toBe(1);
  });
});

describe("csv", () => {
  it("กันสูตร Excel และ escape", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell(-5)).toBe("-5");
    expect(toCsv([["a", 1]]).startsWith("﻿a,1")).toBe(true);
  });
});
