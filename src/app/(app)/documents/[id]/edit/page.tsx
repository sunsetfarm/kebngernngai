import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getDocument } from "@/lib/data/documents";
import { isEditable } from "@/lib/documents/status";
import { DOCUMENT_TYPE_LABEL } from "@/lib/documents/types";
import { formatSatang } from "@/lib/money";
import { uuidSchema } from "@/lib/validation/common";
import { DocumentEditor } from "../../document-editor";
import { newItem } from "../../editor-item";
import { loadEditorData } from "../../editor-data";

export const metadata: Metadata = { title: "แก้ไขเอกสาร" };

const plain = (satang: number) => (satang ? formatSatang(satang).replace(/,/g, "") : "");

async function Editor({ params }: { params: PageProps<"/documents/[id]/edit">["params"] }) {
  const { business } = await requireOnboardedBusiness();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const doc = await getDocument(id);
  if (!doc) notFound();
  if (!isEditable(doc.status)) redirect(`/documents/${id}?error=locked`);
  const { customers, templates } = await loadEditorData();

  return (
    <div className="space-y-5">
      <PageHeader
        title={`แก้ไข${DOCUMENT_TYPE_LABEL[doc.type]}`}
        subtitle={doc.number}
        back={{ href: `/documents/${id}`, label: doc.number }}
      />
      <DocumentEditor
        initial={{
          id: doc.id,
          number: doc.number,
          type: doc.type,
          customer_id: doc.customer?.id ?? "",
          issue_date: doc.issue_date,
          due_date: doc.due_date ?? "",
          discount: plain(doc.discount_satang),
          shipping: plain(doc.shipping_satang),
          vat_mode: doc.vat_mode,
          withholding_rate_bp: doc.withholding_rate_bp,
          notes: doc.notes ?? "",
          items: doc.items.map((i) =>
            newItem({
              name: i.name,
              quantity: String(Number(i.quantity)),
              unit: i.unit ?? "",
              unit_price: formatSatang(i.unit_price_satang).replace(/,/g, ""),
            }),
          ),
        }}
        customers={customers}
        templates={templates}
        vatRegistered={business.vat_registered}
        businessKind={business.kind}
      />
    </div>
  );
}

export default function EditDocumentPage({ params }: PageProps<"/documents/[id]/edit">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}
