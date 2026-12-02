import { bangkokDate, bangkokMonthKey } from "./months";

/**
 * สรุปรายรับสำหรับช่วยเตรียมยื่นภาษี (เกณฑ์เงินสด = นับตามวันที่ได้รับเงินจริง)
 *
 * ใบแจ้งหนี้: ลูกค้าโอน "ยอดสุทธิ" (ยอดรวม − หัก ณ ที่จ่าย) ดังนั้นแต่ละงวดที่รับ
 * จะถูกแปลงกลับเป็นรายได้ก่อนหัก ณ ที่จ่าย ตามสัดส่วน โดยคิดสะสมเพื่อให้รวมทุกงวดแล้วเท่ากับยอดในเอกสารพอดี
 * ใบเสร็จที่ไม่ได้ออกต่อจากใบแจ้งหนี้ (ขายสด) นับตามวันที่ออกใบเสร็จ
 */

export interface TaxDocument {
  id: string;
  number: string;
  customer_name: string | null;
  total_satang: number;
  vat_satang: number;
  withholding_satang: number;
  amount_due_satang: number;
}

export interface TaxPayment {
  id: string;
  document_id: string;
  amount_satang: number;
  paid_at: string;
}

export interface TaxReceipt extends TaxDocument {
  issue_date: string;
}

export interface TaxLine {
  date: string;
  month: string;
  document_number: string;
  customer_name: string | null;
  kind: "payment" | "receipt";
  gross_satang: number;
  withholding_satang: number;
  received_satang: number;
  vat_satang: number;
}

export interface TaxMonth {
  month: string;
  gross_satang: number;
  withholding_satang: number;
  received_satang: number;
  vat_satang: number;
  count: number;
}

export interface TaxReport {
  year: number;
  months: TaxMonth[];
  totals: Omit<TaxMonth, "month">;
  lines: TaxLine[];
}

/** ปัดครึ่งขึ้นแบบจำนวนเต็ม (a*b/c) โดยไม่ผ่าน float */
function mulDivRound(a: number, b: number, c: number): number {
  if (c === 0) return 0;
  const n = BigInt(a) * BigInt(b);
  const d = BigInt(c);
  const q = n / d;
  const r = n % d;
  return Number(r * 2n >= d ? q + 1n : q);
}

/**
 * @param payments การรับเงินที่ยืนยันแล้วทั้งหมดของเอกสารที่เกี่ยวข้อง (รวมงวดก่อนปีนี้ด้วย เพื่อคิดยอดสะสมถูก)
 */
export function buildTaxReport(input: {
  year: number;
  documents: TaxDocument[];
  payments: TaxPayment[];
  receipts: TaxReceipt[];
}): TaxReport {
  const docs = new Map(input.documents.map((d) => [d.id, d]));
  const lines: TaxLine[] = [];

  const byDoc = new Map<string, TaxPayment[]>();
  for (const p of input.payments) {
    if (!docs.has(p.document_id)) continue;
    const list = byDoc.get(p.document_id) ?? [];
    list.push(p);
    byDoc.set(p.document_id, list);
  }

  for (const [docId, list] of byDoc) {
    const doc = docs.get(docId)!;
    list.sort((a, b) => a.paid_at.localeCompare(b.paid_at) || a.id.localeCompare(b.id));
    let cum = 0;
    let prevWht = 0;
    let prevVat = 0;
    for (const p of list) {
      cum += p.amount_satang;
      // ไม่ให้เกินยอดเอกสาร (กันข้อมูลผิดปกติ)
      const capped = Math.min(cum, doc.amount_due_satang);
      const whtCum = mulDivRound(capped, doc.withholding_satang, doc.amount_due_satang);
      const grossCum = capped + whtCum;
      const vatCum = mulDivRound(grossCum, doc.vat_satang, doc.total_satang);
      const wht = whtCum - prevWht;
      const vat = vatCum - prevVat;
      prevWht = whtCum;
      prevVat = vatCum;
      const date = bangkokDate(p.paid_at);
      if (Number(date.slice(0, 4)) !== input.year) continue;
      lines.push({
        date,
        month: bangkokMonthKey(p.paid_at),
        document_number: doc.number,
        customer_name: doc.customer_name,
        kind: "payment",
        received_satang: p.amount_satang,
        withholding_satang: wht,
        gross_satang: p.amount_satang + wht,
        vat_satang: vat,
      });
    }
  }

  for (const r of input.receipts) {
    if (Number(r.issue_date.slice(0, 4)) !== input.year) continue;
    lines.push({
      date: r.issue_date,
      month: r.issue_date.slice(0, 7),
      document_number: r.number,
      customer_name: r.customer_name,
      kind: "receipt",
      gross_satang: r.total_satang,
      withholding_satang: r.withholding_satang,
      received_satang: r.amount_due_satang,
      vat_satang: r.vat_satang,
    });
  }

  lines.sort((a, b) => a.date.localeCompare(b.date) || a.document_number.localeCompare(b.document_number));

  const months: TaxMonth[] = Array.from({ length: 12 }, (_, i) => ({
    month: `${input.year}-${String(i + 1).padStart(2, "0")}`,
    gross_satang: 0,
    withholding_satang: 0,
    received_satang: 0,
    vat_satang: 0,
    count: 0,
  }));
  for (const l of lines) {
    const m = months[Number(l.month.slice(5, 7)) - 1];
    m.gross_satang += l.gross_satang;
    m.withholding_satang += l.withholding_satang;
    m.received_satang += l.received_satang;
    m.vat_satang += l.vat_satang;
    m.count += 1;
  }
  const totals = months.reduce(
    (t, m) => ({
      gross_satang: t.gross_satang + m.gross_satang,
      withholding_satang: t.withholding_satang + m.withholding_satang,
      received_satang: t.received_satang + m.received_satang,
      vat_satang: t.vat_satang + m.vat_satang,
      count: t.count + m.count,
    }),
    { gross_satang: 0, withholding_satang: 0, received_satang: 0, vat_satang: 0, count: 0 },
  );
  return { year: input.year, months, totals, lines };
}

/** ป้องกันสูตรใน Excel (CSV injection) และใส่เครื่องหมายคำพูดเมื่อจำเป็น */
export function csvCell(value: string | number | null): string {
  let s = value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s) && typeof value === "string") s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | null)[][]): string {
  // BOM ให้ Excel อ่านภาษาไทยถูก
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
