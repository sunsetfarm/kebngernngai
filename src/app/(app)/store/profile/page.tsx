import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMyStore } from "@/lib/data/store";
import { parseSocialLinks } from "@/lib/store/profile";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "โปรไฟล์ร้าน" };

async function Profile() {
  await requireOnboardedBusiness();
  const store = await getMyStore();
  if (!store) redirect("/store");
  return (
    <Card>
      <ProfileForm
        displayName={store.display_name}
        bio={store.bio ?? ""}
        social={parseSocialLinks(store.social_links)}
        hasAvatar={!!store.avatar_path}
        hasCover={!!store.cover_path}
      />
    </Card>
  );
}

export default function StoreProfilePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="โปรไฟล์และลิงก์โซเชียล" back={{ href: "/store", label: "ร้านของฉัน" }} />
      <Suspense fallback={<PageSkeleton />}>
        <Profile />
      </Suspense>
    </div>
  );
}
