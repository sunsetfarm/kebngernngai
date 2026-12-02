import type { Metadata } from "next";
import { Suspense } from "react";
import { Clock, FilePlus2, PartyPopper, Wallet } from "lucide-react";
import { Alert, Card, EmptyState, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { requireOnboardedBusiness } from "@/lib/auth";
import { formatBaht } from "@/lib/money";
import { formatThaiDate, todayInBangkok } from "@/lib/date-th";

export const metadata: Metadata = { title: "หน้าแรก" };

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const { business } = await requireOnboardedBusiness();
  const sp = await searchParams;
  const welcome = sp.welcome === "1";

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
        <p className="text-muted">{formatThaiDate(todayInBangkok())}</p>
        <h1 className="text-2xl font-bold">สวัสดี {business.name}</h1>
      </div>

      {/* การ์ดสรุป: ตัวเลขจริงจะมาในเฟส 4 */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="space-y-1">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Wallet aria-hidden size={16} /> รับเงินเดือนนี้
          </span>
          <span className="tabular block text-xl font-bold text-accent">{formatBaht(0)}</span>
        </Card>
        <Card className="space-y-1">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Clock aria-hidden size={16} /> ยอดค้างจ่าย
          </span>
          <span className="tabular block text-xl font-bold">{formatBaht(0)}</span>
        </Card>
      </div>

      <section aria-labelledby="unpaid-heading" className="space-y-3">
        <h2 id="unpaid-heading" className="text-lg font-semibold">
          ใครยังไม่จ่ายเงินคุณ
        </h2>
        <EmptyState
          icon={<FilePlus2 size={40} />}
          title="ยังไม่มีใบแจ้งหนี้"
          description="สร้างใบแจ้งหนี้ใบแรก แล้วส่งลิงก์พร้อม QR ให้ลูกค้าสแกนจ่ายได้ทันที"
          action={
            <ButtonLink href="/documents" size="lg">
              สร้างใบแจ้งหนี้
            </ButtonLink>
          }
        />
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
