import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { DOCUMENT_TYPES, type DocumentType } from "@/lib/documents/types";
import { todayInBangkok } from "@/lib/date-th";
import { uuidSchema } from "@/lib/validation/common";
import { DocumentEditor } from "../document-editor";
import { newItem } from "../editor-item";
import { loadEditorData } from "../editor-data";
import { QuotaNotice } from "@/components/quota-notice";

export const metadata: Metadata = { title: "สร้างเอกสาร" };

const DEFAULT_CREDIT_DAYS = 7;

async function Editor({
  searchParams,
}: {
  searchParams: PageProps<"/documents/new">["searchParams"];
}) {
  const { business } = await requireOnboardedBusiness();
  const sp = await searchParams;
  const type = (DOCUMENT_TYPES as readonly string[]).includes(String(sp.type))
    ? (sp.type as DocumentType)
    : "invoice";
  const { customers, templates } = await loadEditorData();
  const customerParam =
    typeof sp.customer === "string" && uuidSchema.safeParse(sp.customer).success
      ? sp.customer
      : "";
  const customerId = customers.some((c) => c.id === customerParam)
    ? customerParam
    : "";

  const today = todayInBangkok();
  const due = new Date(
    Date.parse(`${today}T00:00:00Z`) + DEFAULT_CREDIT_DAYS * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);

  return (
    <div className="space-y-4">
      <QuotaNotice kind="documents" />
      <DocumentEditor
        initial={{
          type,
          customer_id: customerId,
          issue_date: today,
          due_date: type === "receipt" ? "" : due,
          discount: "",
          shipping: "",
          vat_mode: business.vat_registered ? "exclusive" : "none",
          withholding_rate_bp: 0,
          notes: "",
          items: [newItem()],
        }}
        customers={customers}
        templates={templates}
        vatRegistered={business.vat_registered}
        businessKind={business.kind}
      />
    </div>
  );
}

export default function NewDocumentPage({
  searchParams,
}: PageProps<"/documents/new">) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="สร้างเอกสาร"
        back={{ href: "/documents", label: "เอกสาร" }}
      />
      <Suspense fallback={<PageSkeleton />}>
        <Editor searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
