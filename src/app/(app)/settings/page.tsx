import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, ListPlus, Receipt, LogOut, Pencil, ShieldCheck, Sparkles } from "lucide-react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { PromptPayQr } from "@/components/promptpay-qr";
import { requireOnboardedBusiness } from "@/lib/auth";
import { formatPromptPayId } from "@/lib/thai-id";
import { getMyPlan } from "@/lib/billing/subscription";

export const metadata: Metadata = { title: "ตั้งค่า" };

const KIND_LABEL = { seller: "พ่อค้าแม่ค้า", freelancer: "ฟรีแลนซ์" } as const;

async function Settings({ searchParams }: { searchParams: PageProps<"/settings">["searchParams"] }) {
  const { user, business } = await requireOnboardedBusiness();
  const [sp, plan] = await Promise.all([searchParams, getMyPlan()]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">ตั้งค่า</h1>
      {sp.saved === "1" ? <Alert tone="success">บันทึกข้อมูลร้านแล้ว</Alert> : null}

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">ข้อมูลร้าน</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted">ชื่อ</dt>
          <dd className="font-medium">{business.name}</dd>
          <dt className="text-muted">ประเภท</dt>
          <dd>{KIND_LABEL[business.kind]}</dd>
          <dt className="text-muted">พร้อมเพย์</dt>
          <dd className="tabular">{business.promptpay_id ? formatPromptPayId(business.promptpay_id) : "-"}</dd>
          <dt className="text-muted">ที่อยู่</dt>
          <dd>{business.address ?? "-"}</dd>
          <dt className="text-muted">อีเมล</dt>
          <dd>{user.email ?? "-"}</dd>
        </dl>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted">จด VAT</dt>
          <dd>{business.vat_registered ? "จด" : "ไม่จด"}</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/settings/business" variant="secondary">
            <Pencil aria-hidden size={18} /> แก้ไขข้อมูลร้าน
          </ButtonLink>
          <ButtonLink href="/settings/templates" variant="secondary">
            <ListPlus aria-hidden size={18} /> รายการใช้บ่อย
          </ButtonLink>
          <ButtonLink href="/reports" variant="secondary">
            <Receipt aria-hidden size={18} /> สรุปยื่นภาษี
          </ButtonLink>
        </div>
      </Card>

      <Link
        href="/settings/billing"
        className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 font-medium hover:bg-surface-muted"
      >
        <Sparkles aria-hidden className="text-primary" size={22} />
        <span className="flex-1">
          แพ็กเกจ: <strong>{plan.name}</strong>
        </span>
        <ChevronRight aria-hidden size={20} className="text-muted" />
      </Link>

      <Link
        href="/settings/account"
        className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 font-medium hover:bg-surface-muted"
      >
        <ShieldCheck aria-hidden className="text-primary" size={22} />
        <span className="flex-1">บัญชีและข้อมูลส่วนตัว (ส่งออก/ลบข้อมูล)</span>
        <ChevronRight aria-hidden size={20} className="text-muted" />
      </Link>

      {business.promptpay_id ? (
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">QR รับเงินของคุณ</h2>
          <PromptPayQr promptPayId={business.promptpay_id} accountName={business.name} />
        </Card>
      ) : null}

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">บัญชี</h2>
        <nav className="flex flex-col gap-2 text-primary underline">
          <Link href="/terms">ข้อตกลงการใช้งาน</Link>
          <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link>
        </nav>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary" size="lg">
            <LogOut aria-hidden size={20} /> ออกจากระบบ
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Settings searchParams={searchParams} />
    </Suspense>
  );
}
