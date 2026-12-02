import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { PDF_FONT } from "./fonts";
import { formatSatang } from "@/lib/money";
import { monthLabel } from "@/lib/reports/months";
import { formatThaiDateTime, toBuddhistYear } from "@/lib/date-th";
import type { TaxReport } from "@/lib/reports/tax";
import { TAX_DISCLAIMER } from "@/config/legal";

const BORDER = "#d8dfe9";
const s = StyleSheet.create({
  page: { fontFamily: PDF_FONT, fontSize: 10, lineHeight: 1.5, padding: 36, color: "#0f172a" },
  title: { fontSize: 16, fontWeight: 700, color: "#1e3a8a" },
  muted: { color: "#475569" },
  disclaimer: { marginTop: 10, marginBottom: 12, padding: 8, borderWidth: 1, borderColor: "#92400e", backgroundColor: "#fef3c7" },
  th: { flexDirection: "row", backgroundColor: "#eef2f7", borderTopWidth: 1, borderBottomWidth: 1, borderColor: BORDER, paddingVertical: 4, fontWeight: 700 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: BORDER, paddingVertical: 3 },
  total: { flexDirection: "row", borderTopWidth: 1, borderColor: "#0f172a", paddingVertical: 4, fontWeight: 700 },
  cMonth: { flex: 1, paddingLeft: 4 },
  cNum: { width: 96, textAlign: "right", paddingRight: 4 },
  note: { marginTop: 14, fontSize: 9, color: "#475569" },
});

export function TaxReportPdf({ report, businessName, taxId, showVat }: { report: TaxReport; businessName: string; taxId: string | null; showVat: boolean }) {
  const t = report.totals;
  const cols = (gross: number, wht: number, rec: number, vat: number) => (
    <>
      <Text style={s.cNum}>{formatSatang(gross)}</Text>
      <Text style={s.cNum}>{formatSatang(wht)}</Text>
      <Text style={s.cNum}>{formatSatang(rec)}</Text>
      {showVat ? <Text style={s.cNum}>{formatSatang(vat)}</Text> : null}
    </>
  );
  return (
    <Document title={`สรุปรายรับ ${toBuddhistYear(report.year)}`} author={businessName}>
      <Page size="A4" style={s.page}>
        <Text style={s.title}>สรุปรายรับปี {toBuddhistYear(report.year)}</Text>
        <Text>{businessName}</Text>
        {taxId ? <Text style={s.muted}>เลขประจำตัวผู้เสียภาษี {taxId}</Text> : null}
        <View style={s.disclaimer}>
          <Text style={{ fontWeight: 700 }}>{TAX_DISCLAIMER}</Text>
          <Text>ควรตรวจสอบกับนักบัญชีหรือกรมสรรพากรก่อนยื่นจริง</Text>
        </View>
        <View style={s.th}>
          <Text style={s.cMonth}>เดือน</Text>
          <Text style={s.cNum}>ก่อนหัก ณ ที่จ่าย</Text>
          <Text style={s.cNum}>หัก ณ ที่จ่าย</Text>
          <Text style={s.cNum}>เงินเข้าจริง</Text>
          {showVat ? <Text style={s.cNum}>VAT ที่รวมอยู่</Text> : null}
        </View>
        {report.months.map((m) => (
          <View key={m.month} style={s.tr} wrap={false}>
            <Text style={s.cMonth}>{monthLabel(m.month, "long")}</Text>
            {cols(m.gross_satang, m.withholding_satang, m.received_satang, m.vat_satang)}
          </View>
        ))}
        <View style={s.total}>
          <Text style={s.cMonth}>รวมทั้งปี (บาท)</Text>
          {cols(t.gross_satang, t.withholding_satang, t.received_satang, t.vat_satang)}
        </View>
        <View style={s.note}>
          <Text>นับตามวันที่ได้รับเงินจริงที่ยืนยันแล้ว ไม่นับเอกสารที่ยกเลิก และไม่รวมรายจ่าย</Text>
          <Text>ยอดหัก ณ ที่จ่ายเป็นการคำนวณจากเอกสาร ใช้หนังสือรับรอง 50 ทวิ ตัวจริงประกอบการยื่น</Text>
          <Text>พิมพ์เมื่อ {formatThaiDateTime(new Date())}</Text>
        </View>
      </Page>
    </Document>
  );
}
