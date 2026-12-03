import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMyBlock } from "@/lib/data/store";
import { BLOCK_TYPE_LABEL, isEditableBlockType, parseBlock } from "@/lib/store/blocks";
import { uuidSchema } from "@/lib/validation/common";
import { BlockForm } from "../block-form";

export const metadata: Metadata = { title: "แก้ไขบล็อก" };

async function EditBlock({ params }: { params: PageProps<"/store/blocks/[id]">["params"] }) {
  await requireOnboardedBusiness();
  const { id } = await params;
  const block = uuidSchema.safeParse(id).success ? await getMyBlock(id) : null;
  if (!block || !isEditableBlockType(block.type)) redirect("/store");
  const parsed = parseBlock(block);
  const values: Record<string, string> = {};
  if (parsed) {
    for (const [k, v] of Object.entries(parsed.config)) if (typeof v === "string") values[k] = v;
    if (parsed.type === "youtube") values.url = `https://youtu.be/${parsed.config.videoId}`;
  }
  return (
    <>
      <PageHeader title={`แก้ไข${BLOCK_TYPE_LABEL[block.type]}`} back={{ href: "/store", label: "ร้านของฉัน" }} />
      <Card>
        <BlockForm type={block.type} id={block.id} values={values} />
      </Card>
    </>
  );
}

export default function EditBlockPage({ params }: PageProps<"/store/blocks/[id]">) {
  return (
    <div className="space-y-5">
      <Suspense fallback={<PageSkeleton />}>
        <EditBlock params={params} />
      </Suspense>
    </div>
  );
}
