import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMyStore } from "@/lib/data/store";
import { publicEnv } from "@/lib/env";
import { USERNAME_CHANGE_LIMIT } from "@/lib/store/username";
import { UsernameForm } from "./username-form";

export const metadata: Metadata = { title: "ชื่อร้านในลิงก์" };

async function Username() {
  await requireOnboardedBusiness();
  const store = await getMyStore();
  if (!store) redirect("/store");
  const remaining = Math.max(0, USERNAME_CHANGE_LIMIT - store.username_changes);
  return (
    <div className="space-y-4">
      <Alert tone={remaining > 0 ? "warning" : "danger"}>
        {remaining > 0
          ? `เปลี่ยนได้อีก ${remaining} ครั้ง ลิงก์เดิม (@${store.username}) จะใช้ไม่ได้ทันที และคนอื่นอาจนำชื่อเดิมไปใช้ได้`
          : `เปลี่ยนชื่อครบ ${USERNAME_CHANGE_LIMIT} ครั้งแล้ว ติดต่อทีมงานหากจำเป็นต้องเปลี่ยน`}
      </Alert>
      <Card>
        <UsernameForm current={store.username} remaining={remaining} siteHost={publicEnv.siteUrl().replace(/^https?:\/\//, "")} />
      </Card>
    </div>
  );
}

export default function StoreUsernamePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="ชื่อร้านในลิงก์" back={{ href: "/store", label: "ร้านของฉัน" }} />
      <Suspense fallback={<PageSkeleton />}>
        <Username />
      </Suspense>
    </div>
  );
}
