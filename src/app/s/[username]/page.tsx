import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreView } from "@/components/store/store-view";
import { publicEnv } from "@/lib/env";
import { getPublicStore } from "@/lib/store/public-data";

/**
 * หน้าร้านสาธารณะ เข้าผ่าน /@username (rewrite ใน next.config.ts)
 * ทั้งหน้า cache ไว้ (ISR) และล้างเมื่อเจ้าของร้านแก้ไขผ่าน updateTag
 */

// Cache Components ต้องมี param ตัวอย่างอย่างน้อย 1 ค่า ร้านจริงจะ render ครั้งแรกที่มีคนเปิดแล้ว cache ไว้
export async function generateStaticParams() {
  return [{ username: "demo" }];
}

export async function generateMetadata({ params }: PageProps<"/s/[username]">): Promise<Metadata> {
  const { username } = await params;
  const store = await getPublicStore(username);
  if (!store) return { title: "ไม่พบร้าน", robots: { index: false, follow: false } };
  const description = store.bio?.slice(0, 160) || `ร้าน ${store.displayName} บน เก็บเงินง่าย`;
  const url = `/@${store.username}`;
  return {
    title: { absolute: `${store.displayName} (@${store.username})` },
    description,
    alternates: { canonical: url },
    openGraph: { type: "profile", title: store.displayName, description, url },
    twitter: { card: "summary_large_image", title: store.displayName, description },
  };
}

export default async function StorePage({ params }: PageProps<"/s/[username]">) {
  const { username } = await params;
  const store = await getPublicStore(username);
  if (!store) notFound();
  return <StoreView store={store} siteUrl={publicEnv.siteUrl()} />;
}
