import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { getCurrentUser, getMyBusiness } from "@/lib/auth";
import { getTaxReport } from "@/lib/data/reports";
import { effectivePlan } from "@/lib/billing/plan";
import { getMySubscription } from "@/lib/billing/subscription";
import { todayInBangkok, toBuddhistYear } from "@/lib/date-th";
import { parseReportYear } from "@/lib/reports/year";
import { registerPdfFonts } from "@/lib/pdf/fonts";
import { TaxReportPdf } from "@/lib/pdf/tax-report-pdf";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("ต้องเข้าสู่ระบบ", { status: 401 });
  const business = await getMyBusiness();
  if (!business) return new NextResponse("ไม่พบร้าน", { status: 404 });
  if (!effectivePlan(await getMySubscription()).limits.taxReport) {
    return new NextResponse("รายงานภาษีใช้ได้ในแพ็กเกจ Pro", { status: 403 });
  }

  const year = parseReportYear(req.nextUrl.searchParams.get("year"), todayInBangkok());
  const report = await getTaxReport(year);
  registerPdfFonts();
  const pdf = await renderToBuffer(
    <TaxReportPdf
      report={report}
      businessName={business.name}
      taxId={business.tax_id ?? null}
      showVat={business.vat_registered || report.totals.vat_satang > 0}
    />,
  );
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="income-${toBuddhistYear(year)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
