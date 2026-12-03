import { Document, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { APP_NAME } from "@/config/app";
import type { Business } from "@/lib/auth";
import type { DocumentDetail } from "@/lib/data/documents";
import { DOCUMENT_TYPE_LABEL } from "@/lib/documents/types";
import { bahtText } from "@/lib/baht-text";
import { formatBaht, formatSatang } from "@/lib/money";
import { formatThaiDate } from "@/lib/date-th";
import { buildPromptPayPayload } from "@/lib/promptpay";
import { formatPromptPayId } from "@/lib/thai-id";
import { PDF_FONT } from "./fonts";

const PRIMARY = "#1e3a8a";
const MUTED = "#475569";
const BORDER = "#cbd5e1";

const s = StyleSheet.create({
  page: { fontFamily: PDF_FONT, fontSize: 10, lineHeight: 1.5, padding: 36, paddingBottom: 56, color: "#0f172a" },
  row: { flexDirection: "row" },
  header: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: BORDER, paddingBottom: 10 },
  seller: { flex: 1, paddingRight: 16 },
  logo: { width: 56, height: 56, objectFit: "contain", marginBottom: 4 },
  bizName: { fontSize: 13, fontWeight: 700 },
  muted: { color: MUTED },
  title: { fontSize: 18, lineHeight: 1.7, fontWeight: 700, color: PRIMARY, textAlign: "right" },
  number: { fontSize: 11, fontWeight: 700, textAlign: "right" },
  parties: { flexDirection: "row", marginTop: 12, marginBottom: 12 },
  buyer: { flex: 1, paddingRight: 16 },
  label: { color: MUTED, fontSize: 9 },
  bold: { fontWeight: 700 },
  meta: { width: 170 },
  metaRow: { flexDirection: "row", justifyContent: "space-between" },
  th: { flexDirection: "row", backgroundColor: "#eef2f7", borderTopWidth: 1, borderBottomWidth: 1, borderColor: BORDER, paddingVertical: 4 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: BORDER, paddingVertical: 4 },
  cNo: { width: 22, textAlign: "center" },
  cName: { flex: 1, paddingRight: 6 },
  cQty: { width: 58, textAlign: "right" },
  cUnit: { width: 44, paddingLeft: 6 },
  cPrice: { width: 72, textAlign: "right" },
  cAmount: { width: 80, textAlign: "right", paddingRight: 4 },
  summary: { flexDirection: "row", marginTop: 10 },
  words: { flex: 1, paddingRight: 16 },
  totals: { width: 230 },
  sumRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.5 },
  sumStrong: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderColor: BORDER, marginTop: 3, paddingTop: 3, fontSize: 12, fontWeight: 700, color: PRIMARY },
  notes: { marginTop: 14 },
  bottom: { flexDirection: "row", marginTop: 18, alignItems: "flex-end" },
  qrBox: { width: 150, alignItems: "center", borderWidth: 1, borderColor: BORDER, borderRadius: 6, padding: 8 },
  ppBadge: { backgroundColor: "#113566", color: "#ffffff", fontSize: 9, fontWeight: 700, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 3, marginBottom: 4 },
  sign: { flex: 1, flexDirection: "row", justifyContent: "flex-end" },
  signBox: { width: 160, alignItems: "center", marginLeft: 16 },
  signLine: { borderTopWidth: 0.75, borderColor: MUTED, width: 150, marginTop: 40, marginBottom: 2 },
  footerLeft: { position: "absolute", left: 36, bottom: 24, fontSize: 8, color: MUTED },
});

function QrSvg({ payload, size }: { payload: string; size: number }) {
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return (
    <Svg width={size} height={size} viewBox={`-2 -2 ${n + 4} ${n + 4}`}>
      <Path d={d} fill="#000000" />
    </Svg>
  );
}

function qty(q: string) {
  return Number(q).toLocaleString("th-TH", { maximumFractionDigits: 3 });
}

export interface DocumentPdfProps {
  doc: DocumentDetail;
  business: Business;
  logo?: { data: Buffer; format: "png" | "jpg" } | null;
  watermark: boolean;
}

export function DocumentPdf({ doc, business, logo, watermark }: DocumentPdfProps) {
  const typeLabel = DOCUMENT_TYPE_LABEL[doc.type];
  let qrPayload: string | null = null;
  if (doc.type === "invoice" && business.promptpay_id && doc.amount_due_satang > 0) {
    try {
      qrPayload = buildPromptPayPayload(business.promptpay_id, doc.amount_due_satang);
    } catch {
      qrPayload = null;
    }
  }
  const finalAmount = doc.withholding_satang ? doc.amount_due_satang : doc.total_satang;

  return (
    <Document title={`${typeLabel} ${doc.number}`} author={business.name} creator={APP_NAME} producer={APP_NAME} language="th">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View style={s.seller}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image ไม่มี alt */}
            {logo ? <Image style={s.logo} src={logo} /> : null}
            <Text style={s.bizName}>{business.name}</Text>
            {business.address ? <Text>{business.address}</Text> : null}
            {business.tax_id ? <Text>เลขประจำตัวผู้เสียภาษี {business.tax_id}</Text> : null}
            {business.phone ? <Text>โทร {business.phone}</Text> : null}
          </View>
          <View>
            <Text style={s.title}>{typeLabel}</Text>
            <Text style={s.number}>{doc.number}</Text>
          </View>
        </View>

        <View style={s.parties}>
          <View style={s.buyer}>
            <Text style={s.label}>{doc.type === "quotation" ? "เสนอราคาให้" : "ลูกค้า"}</Text>
            <Text style={s.bold}>{doc.customer?.name ?? "-"}</Text>
            {doc.customer?.address ? <Text>{doc.customer.address}</Text> : null}
            {doc.customer?.tax_id ? <Text>เลขประจำตัวผู้เสียภาษี {doc.customer.tax_id}</Text> : null}
            {doc.customer?.phone ? <Text>โทร {doc.customer.phone}</Text> : null}
          </View>
          <View style={s.meta}>
            <View style={s.metaRow}>
              <Text style={s.muted}>วันที่</Text>
              <Text>{formatThaiDate(doc.issue_date)}</Text>
            </View>
            {doc.due_date ? (
              <View style={s.metaRow}>
                <Text style={s.muted}>{doc.type === "quotation" ? "ยืนราคาถึง" : "ครบกำหนดชำระ"}</Text>
                <Text>{formatThaiDate(doc.due_date)}</Text>
              </View>
            ) : null}
            {doc.source ? (
              <View style={s.metaRow}>
                <Text style={s.muted}>อ้างอิง</Text>
                <Text>{doc.source.number}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={s.th} fixed>
          <Text style={s.cNo}>#</Text>
          <Text style={s.cName}>รายการ</Text>
          <Text style={s.cQty}>จำนวน</Text>
          <Text style={s.cUnit}>หน่วย</Text>
          <Text style={s.cPrice}>ราคา/หน่วย</Text>
          <Text style={s.cAmount}>จำนวนเงิน</Text>
        </View>
        {doc.items.map((i, idx) => (
          <View key={i.id} style={s.tr} wrap={false}>
            <Text style={s.cNo}>{idx + 1}</Text>
            <Text style={s.cName}>{i.name}</Text>
            <Text style={s.cQty}>{qty(i.quantity)}</Text>
            <Text style={s.cUnit}>{i.unit ?? ""}</Text>
            <Text style={s.cPrice}>{formatSatang(i.unit_price_satang)}</Text>
            <Text style={s.cAmount}>{formatSatang(i.amount_satang)}</Text>
          </View>
        ))}

        <View style={s.summary} wrap={false}>
          <View style={s.words}>
            <Text style={s.label}>จำนวนเงิน (ตัวอักษร)</Text>
            <Text style={s.bold}>({bahtText(finalAmount)})</Text>
          </View>
          <View style={s.totals}>
            <SumRow label="รวมรายการ" value={formatSatang(doc.subtotal_satang)} />
            {doc.discount_satang ? <SumRow label="ส่วนลด" value={`-${formatSatang(doc.discount_satang)}`} /> : null}
            {doc.shipping_satang ? <SumRow label="ค่าจัดส่ง" value={formatSatang(doc.shipping_satang)} /> : null}
            {doc.vat_satang ? (
              <>
                <SumRow label="ยอดก่อนภาษีมูลค่าเพิ่ม" value={formatSatang(doc.total_satang - doc.vat_satang)} />
                <SumRow label="ภาษีมูลค่าเพิ่ม 7%" value={formatSatang(doc.vat_satang)} />
              </>
            ) : null}
            {doc.withholding_satang ? (
              <>
                <SumRow label="ยอดรวมทั้งสิ้น" value={formatSatang(doc.total_satang)} />
                <SumRow label={`หัก ณ ที่จ่าย ${doc.withholding_rate_bp / 100}%`} value={`-${formatSatang(doc.withholding_satang)}`} />
                <View style={s.sumStrong}>
                  <Text>ยอดสุทธิที่ต้องชำระ</Text>
                  <Text>{formatBaht(doc.amount_due_satang)}</Text>
                </View>
              </>
            ) : (
              <View style={s.sumStrong}>
                <Text>ยอดรวมทั้งสิ้น</Text>
                <Text>{formatBaht(doc.total_satang)}</Text>
              </View>
            )}
          </View>
        </View>

        {doc.notes ? (
          <View style={s.notes} wrap={false}>
            <Text style={s.label}>หมายเหตุ</Text>
            <Text>{doc.notes}</Text>
          </View>
        ) : null}

        <View style={s.bottom} wrap={false}>
          {qrPayload ? (
            <View style={s.qrBox}>
              <Text style={s.ppBadge}>PromptPay</Text>
              <QrSvg payload={qrPayload} size={110} />
              <Text style={s.bold}>{formatBaht(doc.amount_due_satang)}</Text>
              <Text style={s.muted}>{formatPromptPayId(business.promptpay_id!)}</Text>
              <Text style={{ fontSize: 8, color: MUTED, textAlign: "center" }}>สแกนจ่ายด้วยแอปธนาคาร</Text>
            </View>
          ) : null}
          <View style={s.sign}>
            <View style={s.signBox}>
              <View style={s.signLine} />
              <Text>{doc.type === "receipt" ? "ผู้รับเงิน" : "ผู้ออกเอกสาร"}</Text>
              <Text style={s.muted}>วันที่ ........./........./.........</Text>
            </View>
          </View>
        </View>

        {watermark ? (
          <Text style={s.footerLeft} fixed>
            สร้างด้วย {APP_NAME}
          </Text>
        ) : null}
      </Page>
    </Document>
  );
}

function SumRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.sumRow}>
      <Text style={{ color: MUTED }}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}
