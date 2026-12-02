import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import type { Business } from "@/lib/auth";
import type { DocumentDetail } from "@/lib/data/documents";
import { DocumentPdf } from "./document-pdf";
import { registerPdfFonts } from "./fonts";

const business: Business = {
  id: "b",
  name: "ร้านขนมแม่มาลี",
  kind: "seller",
  promptpay_id: "0812345678",
  promptpay_type: "phone",
  address: "99/1 ถนนสุขุมวิท แขวงคลองเตยเหนือ เขตวัฒนา กรุงเทพมหานคร 10110",
  tax_id: "1234567890121",
  logo_path: null,
  phone: "0812345678",
  vat_registered: true,
  number_prefix_quotation: "QT",
  number_prefix_invoice: "INV",
  number_prefix_receipt: "RC",
  onboarded_at: "2026-12-01T00:00:00Z",
};

const doc: DocumentDetail = {
  id: "d",
  type: "invoice",
  status: "sent",
  number: "INV-2569-0007",
  issue_date: "2026-12-02",
  due_date: "2026-12-09",
  amount_due_satang: 1_040_000,
  total_satang: 1_070_000,
  subtotal_satang: 1_000_000,
  discount_satang: 0,
  shipping_satang: 0,
  vat_mode: "exclusive",
  vat_satang: 70_000,
  withholding_rate_bp: 300,
  withholding_satang: 30_000,
  notes: "กรุณาโอนภายในวันที่กำหนด ขอบคุณที่อุดหนุนค่ะ",
  source_document_id: null,
  created_at: "2026-12-02T00:00:00Z",
  customer: { id: "c", name: "บริษัท ตัวอย่างการค้า จำกัด", phone: null, address: "1 ถนนพระราม 4 กรุงเทพฯ", tax_id: null, line_id: null },
  items: [
    { id: "1", position: 0, name: "ค่าออกแบบโลโก้และอัตลักษณ์องค์กรพร้อมคู่มือการใช้งานฉบับสมบูรณ์สำหรับผู้ประกอบการรายย่อยที่ต้องการภาพลักษณ์น่าเชื่อถือ", quantity: "1", unit: "งาน", unit_price_satang: 800_000, amount_satang: 800_000 },
    { id: "2", position: 1, name: "ปรับแก้ไขเพิ่มเติม (ผู้ใหญ่ ปู่ย่า ญาติ ฎีกา ฐาน)", quantity: "2", unit: "ครั้ง", unit_price_satang: 100_000, amount_satang: 200_000 },
  ],
  source: null,
};

function pdfToText(buf: Buffer): string | null {
  try {
    const dir = mkdtempSync(path.join(tmpdir(), "pdf-"));
    const file = path.join(dir, "doc.pdf");
    writeFileSync(file, buf);
    return execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8" });
  } catch {
    return null; // ไม่มี pdftotext ในเครื่อง
  }
}

describe("DocumentPdf", () => {
  it("สร้าง PDF ภาษาไทยได้ มีข้อความครบ และไม่มีขีดแทรกเวลาตัดคำไทย", async () => {
    registerPdfFonts();
    const buf = await renderToBuffer(<DocumentPdf doc={doc} business={business} watermark />);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    if (process.env.PDF_DEBUG_OUT) writeFileSync(process.env.PDF_DEBUG_OUT, buf);

    const text = pdfToText(buf);
    if (text === null) return;
    const flat = text.replace(/\s+/g, "");
    // pdftotext ถอดสระบางตัวเป็นรูปแบบอื่น (เช่น ำ) จึงตรวจเฉพาะข้อความที่ถอดได้ตรง
    expect(flat).toContain("INV-2569-0007");
    expect(flat).toContain("ร้านขนมแม่มาลี");
    expect(flat).toContain("฿10,400.00");
    expect(flat).toContain("10,700.00");
    expect(flat).toContain("-300.00");
    expect(flat).toContain("2ธ.ค.2569");
    expect(flat).toContain("081-234-5678");
    expect(flat).toContain("สร้างด้วย");
    // ชื่อรายการยาวต้องตัดบรรทัดโดยไม่มี "-" แทรกกลางคำไทย
    expect(text).not.toMatch(/[฀-๿]-\s*$/m);
  });
});
