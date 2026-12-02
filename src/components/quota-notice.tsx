import Link from "next/link";
import { Alert } from "@/components/ui/card";
import { getMySubscription, getMyUsage } from "@/lib/billing/subscription";
import { effectivePlan } from "@/lib/billing/plan";
import { QUOTA_MESSAGE } from "@/config/plans";
import { todayInBangkok } from "@/lib/date-th";

/** แจ้งโควตาแพ็กเกจฟรี (ฝั่ง UI เท่านั้น ฐานข้อมูลบังคับซ้ำอีกชั้น) */
export async function QuotaNotice({ kind }: { kind: "documents" | "customers" }) {
  const plan = effectivePlan(await getMySubscription());
  const limit = kind === "documents" ? plan.limits.documentsPerMonth : plan.limits.customers;
  if (limit === null) return null;
  const usage = await getMyUsage(todayInBangkok());
  const used = kind === "documents" ? usage.documentsThisMonth : usage.customers;
  const left = limit - used;
  const link = (
    <Link href="/settings/billing" className="font-semibold text-primary underline">
      ดูแพ็กเกจ Pro
    </Link>
  );
  if (left <= 0) {
    return (
      <Alert tone="danger">
        {QUOTA_MESSAGE[kind]} {link}
      </Alert>
    );
  }
  if (left <= 3) {
    return (
      <Alert tone="warning">
        แพ็กเกจฟรี{kind === "documents" ? `สร้างเอกสารได้อีก ${left} ฉบับในเดือนนี้` : `เพิ่มลูกค้าได้อีก ${left} ราย`} {link}
      </Alert>
    );
  }
  return null;
}
