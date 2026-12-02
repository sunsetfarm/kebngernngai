import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRightLeft, Copy, Download, Pencil } from "lucide-react";
import { Alert, PageSkeleton } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/status-badge";
import { DocumentPaper } from "@/components/document-paper";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getDerivedDocuments, getDocument } from "@/lib/data/documents";
import { displayStatus, isEditable } from "@/lib/documents/status";
import { DOCUMENT_TYPE_LABEL, NEXT_TYPE } from "@/lib/documents/types";
import { todayInBangkok } from "@/lib/date-th";
import { uuidSchema } from "@/lib/validation/common";
import { convertDocument, duplicateDocument } from "../actions";

export const metadata: Metadata = { title: "เอกสาร" };

const FLASH: Record<string, { tone: "success" | "danger"; text: string }> = {
  created: { tone: "success", text: "บันทึกเอกสารแล้ว" },
  saved: { tone: "success", text: "บันทึกการแก้ไขแล้ว" },
  converted: { tone: "success", text: "สร้างเอกสารใหม่จากเอกสารเดิมแล้ว ตรวจรายละเอียดแล้วแก้ไขได้" },
  duplicated: { tone: "success", text: "ทำสำเนาแล้ว เป็นเอกสารใหม่สถานะร่าง" },
};

async function Detail({ params, searchParams }: { params: PageProps<"/documents/[id]">["params"]; searchParams: PageProps<"/documents/[id]">["searchParams"] }) {
  const { business } = await requireOnboardedBusiness();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [doc, derived, sp] = await Promise.all([getDocument(id), getDerivedDocuments(id), searchParams]);
  if (!doc) notFound();

  const flashKey = Object.keys(FLASH).find((k) => sp[k] === "1");
  const next = NEXT_TYPE[doc.type];
  const editable = isEditable(doc.status);

  return (
    <div className="space-y-5">
      <PageHeader
        title={doc.number}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {DOCUMENT_TYPE_LABEL[doc.type]} <StatusBadge status={displayStatus(doc, todayInBangkok())} />
          </span>
        }
        back={{ href: "/documents", label: "เอกสาร" }}
      />

      {flashKey ? <Alert tone={FLASH[flashKey].tone}>{FLASH[flashKey].text}</Alert> : null}
      {sp.error === "locked" ? <Alert tone="danger">เอกสารนี้แก้ไขไม่ได้แล้ว ใช้ &quot;ทำสำเนา&quot; เพื่อออกใบใหม่</Alert> : null}
      {sp.error === "derive" ? <Alert tone="danger">สร้างเอกสารใหม่ไม่สำเร็จ ลองใหม่อีกครั้ง</Alert> : null}

      <div className="grid grid-cols-2 gap-2">
        <ButtonLink href={`/documents/${doc.id}/pdf`} variant="primary" className="col-span-2 min-h-12">
          <Download aria-hidden size={20} /> ดาวน์โหลด PDF
        </ButtonLink>
        {editable ? (
          <ButtonLink href={`/documents/${doc.id}/edit`} variant="secondary">
            <Pencil aria-hidden size={18} /> แก้ไข
          </ButtonLink>
        ) : null}
        <form action={duplicateDocument} className={editable ? "" : "col-span-2"}>
          <input type="hidden" name="id" value={doc.id} />
          <Button type="submit" variant="secondary" className="w-full">
            <Copy aria-hidden size={18} /> ทำสำเนา
          </Button>
        </form>
        {next ? (
          <form action={convertDocument} className="col-span-2">
            <input type="hidden" name="id" value={doc.id} />
            <Button type="submit" variant="secondary" className="w-full">
              <ArrowRightLeft aria-hidden size={18} /> สร้าง{DOCUMENT_TYPE_LABEL[next]}จากเอกสารนี้
            </Button>
          </form>
        ) : null}
      </div>

      {derived.length ? (
        <Alert tone="info">
          มีเอกสารที่สร้างต่อจากใบนี้:{" "}
          {derived.map((d, i) => (
            <span key={d.id}>
              {i ? ", " : ""}
              <Link href={`/documents/${d.id}`} className="font-semibold text-primary underline">
                {d.number}
              </Link>
            </span>
          ))}
        </Alert>
      ) : null}

      <DocumentPaper doc={doc} business={business} />
    </div>
  );
}

export default function DocumentPage(props: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Detail params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
