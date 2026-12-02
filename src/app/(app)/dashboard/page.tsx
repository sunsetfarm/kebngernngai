import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, FilePlus2, MessageCircle, PartyPopper, Receipt, Wallet } from "lucide-react";
import { Alert, Card, EmptyState, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { requireOnboardedBusiness } from "@/lib/auth";
import { formatBaht } from "@/lib/money";
import { formatThaiDate, todayInBangkok } from "@/lib/date-th";
import { listDocuments } from "@/lib/data/documents";
import { getDashboard } from "@/lib/data/reports";
import { DocumentList } from "@/components/document-list";
import { IncomeChart } from "@/components/income-chart";

export const metadata: Metadata = { title: "หน้าแรก" };

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const { business } = await requireOnboardedBusiness();
  const sp = await searchParams;
  const welcome = sp.welcome === "1";
  const today = todayInBangkok();
  const [dash, recent] = await Promise.all([getDashboard(today), listDocuments({ limit: 5 })]);
  const topDebtors = dash.debtors.slice(0, 5);

  return (
    <div className="space-y-6">
      {welcome ? (
        <Alert tone="success">
          <span className="flex items-center gap-2 font-semibold">
            <PartyPopper aria-hidden size={20} /> ตั้งค่าร้านเรียบร้อย พร้อมเก็บเงินแล้ว
          </span>
        </Alert>
      ) : null}

      <div>
        <p className="text-muted">{formatThaiDate(today)}</p>
        <h1 className="text-2xl font-bold">สวัสดี {business.name}</h1>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="space-y-1">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Wallet aria-hidden size={16} /> รับเงินเดือนนี้
          </span>
          <span className="tabular block text-xl font-bold text-accent">{formatBaht(dash.receivedThisMonth)}</span>
        </Card>
        <Card className="space-y-1">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Clock aria-hidden size={16} /> ยอดค้างจ่าย
          </span>
          <span className={`tabular block text-xl font-bold ${dash.totalOutstanding ? "text-danger" : ""}`}>
            {formatBaht(dash.totalOutstanding)}
          </span>
        </Card>
        <Card className="col-span-2 flex items-center justify-between gap-3 py-4">
          <span className="flex items-center gap-1.5 text-muted">
            <AlertTriangle aria-hidden size={18} /> เอกสารเกินกำหนด
          </span>
          <span className={`tabular text-xl font-bold ${dash.overdueCount ? "text-danger" : ""}`}>{dash.overdueCount} ใบ</span>
        </Card>
      </div>

      <section aria-labelledby="debtors-heading" className="space-y-3">
        <h2 id="debtors-heading" className="text-lg font-semibold">
          ใครยังไม่จ่าย
        </h2>
        {topDebtors.length ? (
          <ul className="space-y-2">
            {topDebtors.map((d) => (
              <li key={d.id} className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-3">
                <Link href={`/documents/${d.id}`} className="min-w-0 flex-1 rounded-lg p-1">
                  <span className="block truncate font-semibold">{d.customer?.name ?? "ไม่ระบุลูกค้า"}</span>
                  <span className="block text-sm text-muted">
                    {d.number} ·{" "}
                    {d.overdue ? (
                      <span className="font-medium text-danger">เกินกำหนด {d.days_overdue} วัน</span>
                    ) : d.due_date ? (
                      `ครบกำหนด ${formatThaiDate(d.due_date)}`
                    ) : (
                      "ไม่มีวันครบกำหนด"
                    )}
                  </span>
                  <span className="tabular block font-semibold">{formatBaht(d.outstanding_satang)}</span>
                </Link>
                <ButtonLink href={`/documents/${d.id}/remind`} variant="secondary" className="shrink-0">
                  <MessageCircle aria-hidden size={18} /> ทวง
                </ButtonLink>
              </li>
            ))}
          </ul>
        ) : (
          <Card className="flex items-center gap-3">
            <CheckCircle2 aria-hidden className="shrink-0 text-accent" size={28} />
            <p>ตอนนี้ไม่มีใครค้างจ่าย</p>
          </Card>
        )}
        {dash.debtors.length > topDebtors.length ? (
          <p className="text-sm text-muted">และอีก {dash.debtors.length - topDebtors.length} ใบ ดูทั้งหมดได้ที่หน้าเอกสาร</p>
        ) : null}
      </section>

      <Card>
        <IncomeChart data={dash.monthly} />
      </Card>

      <Link
        href="/reports"
        className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 font-medium hover:bg-surface-muted"
      >
        <Receipt aria-hidden className="text-primary" size={22} />
        <span className="flex-1">สรุปรายรับสำหรับยื่นภาษี</span>
        <ChevronRight aria-hidden size={20} className="text-muted" />
      </Link>

      <section aria-labelledby="recent-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="recent-heading" className="text-lg font-semibold">
            เอกสารล่าสุด
          </h2>
          <ButtonLink href="/documents/new?type=invoice" variant="ghost">
            <FilePlus2 aria-hidden size={18} /> สร้าง
          </ButtonLink>
        </div>
        {recent.length ? <DocumentList docs={recent} today={today} /> : <EmptyState
          icon={<FilePlus2 size={40} />}
          title="ยังไม่มีใบแจ้งหนี้"
          description="สร้างใบแจ้งหนี้ใบแรก แล้วส่งลิงก์พร้อม QR ให้ลูกค้าสแกนจ่ายได้ทันที"
          action={
            <ButtonLink href="/documents/new?type=invoice" size="lg">
              สร้างใบแจ้งหนี้
            </ButtonLink>
          }
        />}
      </section>
    </div>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}
