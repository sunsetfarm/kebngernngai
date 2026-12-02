import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppLogo } from "@/components/layout/logo";
import { PageSkeleton } from "@/components/ui/card";
import { getMyBusiness, requireUser } from "@/lib/auth";
import { OnboardingWizard } from "./onboarding-wizard";

export const metadata: Metadata = { title: "ตั้งค่าร้านของคุณ" };

async function Wizard() {
  await requireUser();
  const business = await getMyBusiness();
  if (business?.onboarded_at) redirect("/dashboard");
  return (
    <OnboardingWizard
      defaults={{
        name: business?.name ?? "",
        kind: business?.kind ?? "",
        promptpayId: business?.promptpay_id ?? "",
        address: business?.address ?? "",
        taxId: business?.tax_id ?? "",
      }}
    />
  );
}

export default function OnboardingPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-md flex-1 space-y-6 px-5 py-8">
      <AppLogo />
      <div>
        <h1 className="text-2xl font-bold">ตั้งค่าร้านใน 3 ขั้นตอน</h1>
        <p className="text-muted">ใช้เวลาไม่ถึง 2 นาที แก้ไขทีหลังได้เสมอ</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Wizard />
      </Suspense>
    </main>
  );
}
