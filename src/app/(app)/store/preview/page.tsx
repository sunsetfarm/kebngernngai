import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StoreView } from "@/components/store/store-view";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMySubscription } from "@/lib/billing/subscription";
import { effectivePlanId } from "@/lib/billing/plan";
import { getMyStore, listMyBlocks } from "@/lib/data/store";
import { publicEnv } from "@/lib/env";
import { parseBlock } from "@/lib/store/blocks";
import { parseSocialLinks } from "@/lib/store/profile";
import { storeMediaUrl } from "@/lib/store/public-data";

export const metadata: Metadata = { title: "ตัวอย่างหน้าร้าน", robots: { index: false } };

async function Preview() {
  await requireOnboardedBusiness();
  const store = await getMyStore();
  if (!store) redirect("/store");
  const [blocks, sub] = await Promise.all([listMyBlocks(store.id), getMySubscription()]);
  const isPro = effectivePlanId(sub) === "pro";
  return (
    <div className="space-y-4">
      <PageHeader title="ตัวอย่างหน้าร้าน" back={{ href: "/store", label: "กลับไปแก้ไขร้าน" }} />
      {store.is_published ? (
        <Alert tone="success">
          ร้านเผยแพร่แล้วที่{" "}
          <a href={`/@${store.username}`} className="font-semibold underline">
            /@{store.username}
          </a>
        </Alert>
      ) : (
        <Alert tone="warning">ร้านยังไม่เผยแพร่ หน้านี้เห็นเฉพาะคุณ</Alert>
      )}
      <div className="overflow-hidden rounded-2xl border border-border">
        <StoreView
          preview
          siteUrl={publicEnv.siteUrl()}
          store={{
            username: store.username,
            displayName: store.display_name,
            bio: store.bio,
            avatarUrl: storeMediaUrl(store.avatar_path),
            coverUrl: storeMediaUrl(store.cover_path),
            socialLinks: parseSocialLinks(store.social_links),
            theme: store.theme,
            primaryColor: store.primary_color,
            colorScheme: store.color_scheme,
            hideBadge: store.brand_badge_hidden && isPro,
            isPro,
            blocks: blocks.filter((b) => b.is_visible).flatMap((b) => {
              const p = parseBlock(b);
              return p ? [p] : [];
            }),
            updatedAt: "",
          }}
        />
      </div>
    </div>
  );
}

export default function StorePreviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Preview />
    </Suspense>
  );
}
