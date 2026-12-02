import type { Metadata } from "next";
import { Suspense } from "react";
import { Download, FileSpreadsheet, Info, Lock } from "lucide-react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getTaxReport, reportYears } from "@/lib/data/reports";
import { todayInBangkok, toBuddhistYear } from "@/lib/date-th";
import { formatBaht } from "@/lib/money";
import { monthLabel } from "@/lib/reports/months";
import { parseReportYear } from "@/lib/reports/year";
import { TAX_DISCLAIMER } from "@/config/legal";
import { effectivePlan } from "@/lib/billing/plan";
import { getMySubscription } from "@/lib/billing/subscription";

export const metadata: Metadata = { title: "สรุปสำหรับยื่นภาษี" };

async function Report({ searchParams }: { searchParams: PageProps<"/reports">["searchParams"] }) {
  const { business } = await requireOnboardedBusiness();
  const sp = await searchParams;
  const today = todayInBangkok();
  const year = parseReportYear(sp.year, today);
  const plan = effectivePlan(await getMySubscription());
  if (!plan.limits.taxReport) {
    return (
      <div className="space-y-5">
        <PageHeader title="สรุปสำหรับยื่นภาษี" subtitle="รายรับรายปี แยกเดือน พร้อมยอดหัก ณ ที่จ่าย" />
        <Card className="space-y-3">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <Lock aria-hidden size={20} className="text-primary" /> ใช้ได้ในแพ็กเกจ Pro
          </p>
          <p className="text-muted">
            สรุปรายรับทั้งปีแยกรายเดือน ยอดที่ถูกหัก ณ ที่จ่าย และส่งออกเป็น PDF/CSV ไว้ใช้ตอนยื่นภาษี
          </p>
          <p className="text-sm text-muted">{TAX_DISCLAIMER}</p>
          <ButtonLink href="/settings/billing" className="w-full">
            ดูแพ็กเกจ Pro
          </ButtonLink>
        </Card>
      </div>
    );
  }
  const report = await getTaxReport(year);
  const showVat = business.vat_registered || report.totals.vat_satang > 0;
  const t = report.totals;

  return (
    <div className="space-y-5">
      <PageHeader title="สรุปสำหรับยื่นภาษี" subtitle={`รายรับปี ${toBuddhistYear(year)} แยกรายเดือน`} />

      <Alert tone="warning">
        <span className="flex gap-2">
          <Info aria-hidden size={20} className="mt-0.5 shrink-0" />
          <span>
            <strong>{TAX_DISCLAIMER}</strong> ควรตรวจสอบกับนักบัญชีหรือกรมสรรพากรก่อนยื่นจริง
          </span>
        </span>
      </Alert>

      <form className="flex items-end gap-2" action="/reports">
        <div className="flex-1 space-y-1.5">
          <label htmlFor="year" className="block font-medium">
            ปีภาษี (พ.ศ.)
          </label>
          <select
            id="year"
            name="year"
            defaultValue={year}
            className="block w-full min-h-12 rounded-xl border border-border bg-surface px-4 text-base"
          >
            {reportYears(today).map((y) => (
              <option key={y} value={y}>
                {toBuddhistYear(y)}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary">
          ดู
        </Button>
      </form>

      <dl className="grid grid-cols-2 gap-3">
        <Card className="space-y-1">
          <dt className="text-sm text-muted">รายได้ก่อนหัก ณ ที่จ่าย</dt>
          <dd className="tabular text-xl font-bold">{formatBaht(t.gross_satang)}</dd>
        </Card>
        <Card className="space-y-1">
          <dt className="text-sm text-muted">ถูกหัก ณ ที่จ่ายไว้</dt>
          <dd className="tabular text-xl font-bold">{formatBaht(t.withholding_satang)}</dd>
        </Card>
        <Card className="space-y-1">
          <dt className="text-sm text-muted">เงินเข้าจริง</dt>
          <dd className="tabular text-xl font-bold text-accent">{formatBaht(t.received_satang)}</dd>
        </Card>
        <Card className="space-y-1">
          <dt className="text-sm text-muted">{showVat ? "VAT ที่รวมอยู่" : "จำนวนรายการ"}</dt>
          <dd className="tabular text-xl font-bold">{showVat ? formatBaht(t.vat_satang) : `${t.count} รายการ`}</dd>
        </Card>
      </dl>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[22rem] text-sm">
          <caption className="sr-only">รายรับรายเดือนปี {toBuddhistYear(year)}</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th scope="col" className="px-3 py-2 font-medium">เดือน</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">ก่อนหัก</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">หัก ณ ที่จ่าย</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">เงินเข้า</th>
              {showVat ? <th scope="col" className="px-3 py-2 text-right font-medium">VAT</th> : null}
            </tr>
          </thead>
          <tbody>
            {report.months.map((m) => (
              <tr key={m.month} className={`border-b border-border ${m.count ? "" : "text-muted"}`}>
                <th scope="row" className="px-3 py-2 text-left font-normal">{monthLabel(m.month)}</th>
                <td className="tabular px-3 py-2 text-right">{formatBaht(m.gross_satang)}</td>
                <td className="tabular px-3 py-2 text-right">{formatBaht(m.withholding_satang)}</td>
                <td className="tabular px-3 py-2 text-right">{formatBaht(m.received_satang)}</td>
                {showVat ? <td className="tabular px-3 py-2 text-right">{formatBaht(m.vat_satang)}</td> : null}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="px-3 py-2 text-left">รวม</th>
              <td className="tabular px-3 py-2 text-right">{formatBaht(t.gross_satang)}</td>
              <td className="tabular px-3 py-2 text-right">{formatBaht(t.withholding_satang)}</td>
              <td className="tabular px-3 py-2 text-right">{formatBaht(t.received_satang)}</td>
              {showVat ? <td className="tabular px-3 py-2 text-right">{formatBaht(t.vat_satang)}</td> : null}
            </tr>
          </tfoot>
        </table>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <ButtonLink href={`/reports/pdf?year=${year}`} variant="primary" className="col-span-2 min-h-12">
          <Download aria-hidden size={20} /> ดาวน์โหลด PDF
        </ButtonLink>
        <ButtonLink href={`/reports/csv?year=${year}&kind=monthly`} variant="secondary">
          <FileSpreadsheet aria-hidden size={18} /> CSV รายเดือน
        </ButtonLink>
        <ButtonLink href={`/reports/csv?year=${year}&kind=detail`} variant="secondary">
          <FileSpreadsheet aria-hidden size={18} /> CSV ทุกรายการ
        </ButtonLink>
      </div>

      <details className="rounded-2xl border border-border bg-surface p-4 text-sm">
        <summary className="cursor-pointer font-semibold">ตัวเลขนี้คิดอย่างไร</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>นับตาม &quot;วันที่ได้รับเงินจริง&quot; ที่ยืนยันแล้ว (เวลาไทย) ไม่ใช่วันที่ออกใบแจ้งหนี้</li>
          <li>ถ้าลูกค้าหัก ณ ที่จ่าย ระบบคิดกลับเป็นรายได้ก่อนหักตามสัดส่วนของแต่ละงวดที่รับ</li>
          <li>ใบเสร็จที่ออกเองโดยไม่ได้ออกต่อจากใบแจ้งหนี้ นับตามวันที่ออกใบเสร็จ</li>
          <li>ไม่นับเอกสารที่ยกเลิกแล้ว และไม่นับรายจ่าย</li>
          <li>เก็บหนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) ตัวจริงจากลูกค้าไว้ใช้ตอนยื่นภาษี</li>
        </ul>
      </details>
    </div>
  );
}

export default function ReportsPage(props: PageProps<"/reports">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Report searchParams={props.searchParams} />
    </Suspense>
  );
}
