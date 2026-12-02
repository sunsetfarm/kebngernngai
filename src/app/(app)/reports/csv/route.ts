import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, getMyBusiness } from "@/lib/auth";
import { getTaxReport } from "@/lib/data/reports";
import { effectivePlan } from "@/lib/billing/plan";
import { getMySubscription } from "@/lib/billing/subscription";
import { todayInBangkok, toBuddhistYear } from "@/lib/date-th";
import { formatSatang } from "@/lib/money";
import { monthLabel } from "@/lib/reports/months";
import { toCsv } from "@/lib/reports/tax";
import { parseReportYear } from "@/lib/reports/year";
import { TAX_DISCLAIMER } from "@/config/legal";

const money = (s: number) => formatSatang(s).replace(/,/g, "");

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("ต้องเข้าสู่ระบบ", { status: 401 });
  const business = await getMyBusiness();
  if (!business) return new NextResponse("ไม่พบร้าน", { status: 404 });
  if (!effectivePlan(await getMySubscription()).limits.taxReport) {
    return new NextResponse("รายงานภาษีใช้ได้ในแพ็กเกจ Pro", { status: 403 });
  }

  const year = parseReportYear(req.nextUrl.searchParams.get("year"), todayInBangkok());
  const kind = req.nextUrl.searchParams.get("kind") === "detail" ? "detail" : "monthly";
  const r = await getTaxReport(year);
  const be = toBuddhistYear(year);

  let rows: (string | number | null)[][];
  if (kind === "monthly") {
    rows = [
      ["เดือน", "รายได้ก่อนหัก ณ ที่จ่าย (บาท)", "ภาษีหัก ณ ที่จ่าย (บาท)", "เงินเข้าจริง (บาท)", "VAT ที่รวมอยู่ (บาท)", "จำนวนรายการ"],
      ...r.months.map((m) => [monthLabel(m.month, "long"), money(m.gross_satang), money(m.withholding_satang), money(m.received_satang), money(m.vat_satang), m.count]),
      ["รวม", money(r.totals.gross_satang), money(r.totals.withholding_satang), money(r.totals.received_satang), money(r.totals.vat_satang), r.totals.count],
    ];
  } else {
    rows = [
      ["วันที่รับเงิน", "เลขที่เอกสาร", "ลูกค้า", "ประเภท", "รายได้ก่อนหัก ณ ที่จ่าย (บาท)", "ภาษีหัก ณ ที่จ่าย (บาท)", "เงินเข้าจริง (บาท)", "VAT ที่รวมอยู่ (บาท)"],
      ...r.lines.map((l) => [
        l.date,
        l.document_number,
        l.customer_name,
        l.kind === "payment" ? "รับชำระใบแจ้งหนี้" : "ใบเสร็จ",
        money(l.gross_satang),
        money(l.withholding_satang),
        money(l.received_satang),
        money(l.vat_satang),
      ]),
    ];
  }
  rows.push([], [`${business.name} ปี ${be}`], [TAX_DISCLAIMER]);

  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="income-${be}-${kind}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
