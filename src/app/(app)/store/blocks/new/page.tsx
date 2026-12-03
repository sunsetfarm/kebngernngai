import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMyStore } from "@/lib/data/store";
import { BLOCK_TYPE_LABEL, isEditableBlockType } from "@/lib/store/blocks";
import { BlockForm } from "../block-form";

export const metadata: Metadata = { title: "เพิ่มบล็อก" };

async function NewBlock({ searchParams }: { searchParams: PageProps<"/store/blocks/new">["searchParams"] }) {
  await requireOnboardedBusiness();
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  const type = typeof sp.type === "string" ? sp.type : "";
  if (!store || !isEditableBlockType(type)) redirect("/store");
  return (
    <>
      <PageHeader title={`เพิ่ม${BLOCK_TYPE_LABEL[type]}`} back={{ href: "/store", label: "ร้านของฉัน" }} />
      <Card>
        <BlockForm type={type} />
      </Card>
    </>
  );
}

export default function NewBlockPage({ searchParams }: PageProps<"/store/blocks/new">) {
  return (
    <div className="space-y-5">
      <Suspense fallback={<PageSkeleton />}>
        <NewBlock searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
