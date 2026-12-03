import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMyPlan } from "@/lib/billing/subscription";
import { getMyStore } from "@/lib/data/store";
import { STORE_THEMES } from "@/config/store-themes";
import { ThemeForm } from "./theme-form";

export const metadata: Metadata = { title: "ธีมร้าน" };

async function Theme() {
  await requireOnboardedBusiness();
  const [store, plan] = await Promise.all([getMyStore(), getMyPlan()]);
  if (!store) redirect("/store");
  const proThemeExpired = STORE_THEMES[store.theme]?.pro && !plan.limits.storeAllThemes;
  return (
    <div className="space-y-4">
      {proThemeExpired ? (
        <Alert tone="warning">แพ็กเกจ Pro หมดอายุ หน้าร้านจึงแสดงด้วยธีมคลาสสิกชั่วคราว ข้อมูลธีมเดิมยังเก็บไว้</Alert>
      ) : null}
      <Card>
        <ThemeForm
          theme={store.theme}
          colorScheme={store.color_scheme}
          primaryColor={store.primary_color}
          badgeHidden={store.brand_badge_hidden}
          canUseAllThemes={plan.limits.storeAllThemes}
          canHideBadge={plan.limits.storeHideBadge}
        />
      </Card>
    </div>
  );
}

export default function StoreThemePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="ธีมและสี" back={{ href: "/store", label: "ร้านของฉัน" }} />
      <Suspense fallback={<PageSkeleton />}>
        <Theme />
      </Suspense>
    </div>
  );
}
