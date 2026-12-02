import { PromptPayQr } from "@/components/promptpay-qr";
import type { Business } from "@/lib/auth";
import type { DocumentDetail } from "@/lib/data/documents";
import { DOCUMENT_TYPE_LABEL } from "@/lib/documents/types";
import { formatBaht } from "@/lib/money";
import { formatThaiDate } from "@/lib/date-th";
import { formatPromptPayId } from "@/lib/thai-id";

/** หน้าตาเอกสารบนจอ (ข้อมูลชุดเดียวกับ PDF) */
export function DocumentPaper({
  doc,
  business,
  qrAmountSatang = doc.amount_due_satang,
}: {
  doc: DocumentDetail;
  business: Business;
  /** ยอดใน QR (ค่าเริ่มต้น = ยอดที่ต้องโอนทั้งหมด หน้าลูกค้าใช้ยอดคงค้าง) */
  qrAmountSatang?: number;
}) {
  const showQr =
    doc.type === "invoice" && doc.status !== "cancelled" && doc.status !== "paid" && business.promptpay_id && qrAmountSatang > 0;
  return (
    <article className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-label={`${DOCUMENT_TYPE_LABEL[doc.type]} ${doc.number}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <p className="text-lg font-bold">{business.name}</p>
          {business.address ? <p className="whitespace-pre-line text-sm text-muted">{business.address}</p> : null}
          {business.tax_id ? <p className="text-sm text-muted">เลขประจำตัวผู้เสียภาษี {business.tax_id}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-primary">{DOCUMENT_TYPE_LABEL[doc.type]}</p>
          <p className="font-semibold">{doc.number}</p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm text-muted">ลูกค้า</p>
          <p className="font-semibold">{doc.customer?.name ?? "—"}</p>
          {doc.customer?.address ? <p className="whitespace-pre-line text-sm">{doc.customer.address}</p> : null}
          {doc.customer?.tax_id ? <p className="text-sm">เลขประจำตัวผู้เสียภาษี {doc.customer.tax_id}</p> : null}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm sm:justify-self-end">
          <dt className="text-muted">วันที่</dt>
          <dd>{formatThaiDate(doc.issue_date)}</dd>
          {doc.due_date ? (
            <>
              <dt className="text-muted">{doc.type === "quotation" ? "ยืนราคาถึง" : "ครบกำหนด"}</dt>
              <dd>{formatThaiDate(doc.due_date)}</dd>
            </>
          ) : null}
          {doc.source ? (
            <>
              <dt className="text-muted">อ้างอิง</dt>
              <dd>{doc.source.number}</dd>
            </>
          ) : null}
        </dl>
      </div>

      <table className="tabular w-full text-sm">
        <caption className="sr-only">รายการ</caption>
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th scope="col" className="py-2 font-medium">
              รายการ
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              จำนวนเงิน
            </th>
          </tr>
        </thead>
        <tbody>
          {doc.items.map((i) => (
            <tr key={i.id} className="border-b border-border align-top">
              <td className="py-2 pr-3">
                <span className="block">{i.name}</span>
                <span className="text-muted">
                  {Number(i.quantity).toLocaleString("th-TH", { maximumFractionDigits: 3 })} {i.unit ?? ""} × {formatBaht(i.unit_price_satang)}
                </span>
              </td>
              <td className="py-2 text-right">{formatBaht(i.amount_satang)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="tabular ml-auto max-w-xs space-y-1 text-sm">
        <SumRow label="รวมรายการ" value={formatBaht(doc.subtotal_satang)} />
        {doc.discount_satang ? <SumRow label="ส่วนลด" value={`-${formatBaht(doc.discount_satang)}`} /> : null}
        {doc.shipping_satang ? <SumRow label="ค่าจัดส่ง" value={formatBaht(doc.shipping_satang)} /> : null}
        {doc.vat_satang ? (
          <>
            <SumRow label="ยอดก่อน VAT" value={formatBaht(doc.total_satang - doc.vat_satang)} />
            <SumRow label="VAT 7%" value={formatBaht(doc.vat_satang)} />
          </>
        ) : null}
        <SumRow label="ยอดรวมทั้งสิ้น" value={formatBaht(doc.total_satang)} strong={!doc.withholding_satang} />
        {doc.withholding_satang ? (
          <>
            <SumRow label={`หัก ณ ที่จ่าย ${doc.withholding_rate_bp / 100}%`} value={`-${formatBaht(doc.withholding_satang)}`} />
            <SumRow label="ยอดสุทธิที่ต้องโอน" value={formatBaht(doc.amount_due_satang)} strong />
          </>
        ) : null}
      </dl>

      {doc.notes ? (
        <div>
          <p className="text-sm text-muted">หมายเหตุ</p>
          <p className="whitespace-pre-line">{doc.notes}</p>
        </div>
      ) : null}

      {showQr ? (
        <div className="flex flex-col items-center gap-2 border-t border-border pt-4">
          <p className="font-semibold">สแกนจ่ายด้วยแอปธนาคาร</p>
          <PromptPayQr promptPayId={business.promptpay_id!} amountSatang={qrAmountSatang} accountName={business.name} size={200} />
          <p className="text-sm text-muted">พร้อมเพย์ {formatPromptPayId(business.promptpay_id!)}</p>
        </div>
      ) : null}
    </article>
  );
}

function SumRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "border-t border-border pt-1.5 text-base font-bold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
