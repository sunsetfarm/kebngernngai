import type { Metadata } from "next";
import { Suspense } from "react";
import { Check, CreditCard, ExternalLink, QrCode } from "lucide-react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMySubscription, getMyUsage } from "@/lib/billing/subscription";
import { effectivePlan } from "@/lib/billing/plan";
import { CHECKOUT_OPTIONS, type CheckoutOption } from "@/lib/billing/options";
import { isBillingConfigured, isTestMode } from "@/lib/billing/stripe";
import { PLANS } from "@/config/plans";
import { formatBaht } from "@/lib/money";
import { formatThaiDate, todayInBangkok } from "@/lib/date-th";
import { openPortal, startCheckout } from "./actions";

export const metadata: Metadata = { title: "แพ็กเกจ" };

const FLASH: Record<string, { tone: "success" | "info" | "danger"; text: string }> = {
  success: { tone: "success", text: "ชำระเงินเรียบร้อย ระบบจะเปลี่ยนเป็น Pro ภายในไม่กี่วินาที (ถ้ายังไม่เปลี่ยน ลองรีเฟรชหน้านี้)" },
  cancel: { tone: "info", text: "ยกเลิกการชำระเงินแล้ว ยังไม่มีการเรียกเก็บเงิน" },
};

const ERRORS: Record<string, string> = {
  not_configured: "ระบบชำระเงินยังไม่เปิดใช้งาน",
  already_subscribed: "คุณมีแพ็กเกจที่ตัดบัตรอัตโนมัติอยู่แล้ว จัดการได้ที่ปุ่ม \"จัดการการชำระเงินและใบเสร็จ\"",
  prepaid_active: "คุณจ่ายล่วงหน้าด้วยพร้อมเพย์อยู่แล้ว เปลี่ยนเป็นตัดบัตรได้หลังหมดอายุ",
  checkout: "เปิดหน้าชำระเงินไม่สำเร็จ ลองใหม่อีกครั้ง",
};

const PRO_FEATURES = ["เอกสารไม่จำกัด", "ลูกค้าไม่จำกัด", "PDF ไม่มีข้อความลายน้ำ", "แสดงโลโก้ร้านใน PDF", "สรุปรายรับสำหรับยื่นภาษี (PDF/CSV)"];

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const full = used >= limit;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className={`tabular font-semibold ${full ? "text-danger" : ""}`}>
          {used} / {limit}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit}>
        <div className={`h-full rounded-full ${full ? "bg-danger" : "bg-primary"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function OptionButton({ option, disabled }: { option: CheckoutOption; disabled: boolean }) {
  const o = CHECKOUT_OPTIONS[option];
  const Icon = o.method === "card" ? CreditCard : QrCode;
  return (
    <form action={startCheckout}>
      <input type="hidden" name="option" value={option} />
      <button
        type="submit"
        disabled={disabled}
        className="flex w-full items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-left hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon aria-hidden className="mt-0.5 shrink-0 text-primary" size={22} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="font-semibold">{o.label}</span>
            <span className="tabular font-bold">
              {formatBaht(o.amountSatang)}
              <span className="text-sm font-normal text-muted">/{o.interval === "year" ? "ปี" : "เดือน"}</span>
            </span>
          </span>
          <span className="mt-1 block text-sm text-muted">{o.detail}</span>
        </span>
      </button>
    </form>
  );
}

async function Billing({ searchParams }: { searchParams: PageProps<"/settings/billing">["searchParams"] }) {
  await requireOnboardedBusiness();
  const sp = await searchParams;
  const [sub, usage] = await Promise.all([getMySubscription(), getMyUsage(todayInBangkok())]);
  const plan = effectivePlan(sub);
  const configured = isBillingConfigured();
  const isPro = plan.id === "pro";
  const hasCardSub = !!sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status);
  const flash = typeof sp.checkout === "string" ? FLASH[sp.checkout] : undefined;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const free = PLANS.free.limits;

  return (
    <div className="space-y-5">
      <PageHeader title="แพ็กเกจ" back={{ href: "/settings", label: "ตั้งค่า" }} />
      {flash ? <Alert tone={flash.tone}>{flash.text}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {configured && isTestMode() ? (
        <Alert tone="warning">
          <strong>โหมดทดสอบ</strong> ไม่มีการเก็บเงินจริง ใช้บัตรทดสอบ 4242 4242 4242 4242 (วันหมดอายุในอนาคต CVC ใดก็ได้)
        </Alert>
      ) : null}

      <Card className="space-y-3">
        <p className="text-sm text-muted">แพ็กเกจปัจจุบัน</p>
        <p className="text-2xl font-bold">{plan.name}</p>
        {isPro && sub?.plan_expires_at ? (
          <p>
            {sub.payment_method === "promptpay"
              ? `ใช้ได้ถึง ${formatThaiDate(sub.plan_expires_at)} (จ่ายด้วยพร้อมเพย์ ไม่มีการตัดเงินซ้ำ ต้องสแกนจ่ายเองเพื่อต่ออายุ)`
              : sub.cancel_at_period_end
                ? `ยกเลิกแล้ว ใช้ได้ถึง ${formatThaiDate(sub.plan_expires_at)} จากนั้นกลับเป็นแพ็กเกจฟรี`
                : `ตัดบัตรรอบถัดไป ${formatThaiDate(sub.plan_expires_at)}`}
          </p>
        ) : null}
        {sub?.status === "past_due" ? <Alert tone="danger">ตัดบัตรไม่สำเร็จ กรุณาอัปเดตบัตรเพื่อใช้ Pro ต่อ</Alert> : null}
        {!isPro ? (
          <div className="space-y-3 pt-1">
            <UsageBar label="เอกสารเดือนนี้" used={usage.documentsThisMonth} limit={free.documentsPerMonth!} />
            <UsageBar label="ลูกค้า" used={usage.customers} limit={free.customers!} />
            <p className="text-sm text-muted">
              ถ้าหมดอายุหรือเลิกใช้ Pro ข้อมูลทั้งหมดยังอยู่ครบ เปิดดูและดาวน์โหลดได้ตามปกติ
            </p>
          </div>
        ) : null}
        {sub?.stripe_customer_id && configured ? (
          <form action={openPortal}>
            <Button type="submit" variant="secondary" className="w-full">
              <ExternalLink aria-hidden size={18} /> จัดการการชำระเงินและใบเสร็จ
            </Button>
          </form>
        ) : null}
      </Card>

      {!hasCardSub ? (
        <section aria-labelledby="upgrade" className="space-y-3">
          <h2 id="upgrade" className="text-lg font-semibold">
            {isPro ? "ต่ออายุ Pro" : "อัปเกรดเป็น Pro"}
          </h2>
          <ul className="space-y-1.5">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2">
                <Check aria-hidden size={18} className="shrink-0 text-accent" /> {f}
              </li>
            ))}
          </ul>
          {!configured ? <Alert tone="info">ระบบชำระเงินยังไม่เปิดใช้งาน</Alert> : null}
          <div className="space-y-2">
            {(isPro && sub?.payment_method === "promptpay"
              ? (["promptpay_yearly"] as const)
              : (["card_monthly", "card_yearly", "promptpay_yearly"] as const)
            ).map((o) => (
              <OptionButton key={o} option={o} disabled={!configured} />
            ))}
          </div>
          <p className="text-sm text-muted">
            ชำระผ่าน Stripe เราไม่เก็บข้อมูลบัตรของคุณ ดูและดาวน์โหลดใบเสร็จได้ที่ปุ่ม &quot;จัดการการชำระเงินและใบเสร็จ&quot; หลังชำระเงิน
          </p>
        </section>
      ) : null}
    </div>
  );
}

export default function BillingPage(props: PageProps<"/settings/billing">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Billing searchParams={props.searchParams} />
    </Suspense>
  );
}
