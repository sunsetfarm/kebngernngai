import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileText, Plus, Search } from "lucide-react";
import { EmptyState, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { DocumentList } from "@/components/document-list";
import { requireOnboardedBusiness } from "@/lib/auth";
import { listDocuments } from "@/lib/data/documents";
import { DOCUMENT_TYPE_LABEL, DOCUMENT_TYPES, type DocumentType } from "@/lib/documents/types";
import { todayInBangkok } from "@/lib/date-th";

export const metadata: Metadata = { title: "เอกสาร" };

async function Documents({ searchParams }: { searchParams: PageProps<"/documents">["searchParams"] }) {
  await requireOnboardedBusiness();
  const sp = await searchParams;
  const type = (DOCUMENT_TYPES as readonly string[]).includes(String(sp.type)) ? (sp.type as DocumentType) : undefined;
  const q = typeof sp.q === "string" ? sp.q : "";
  const docs = await listDocuments({ type, search: q });

  const tabs: { label: string; value?: DocumentType }[] = [
    { label: "ทั้งหมด" },
    ...DOCUMENT_TYPES.map((t) => ({ label: DOCUMENT_TYPE_LABEL[t], value: t })),
  ];

  return (
    <div className="space-y-4">
      <nav aria-label="ประเภทเอกสาร" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {tabs.map((t) => {
            const active = t.value === type;
            return (
              <li key={t.label} className="shrink-0">
                <Link
                  href={t.value ? `/documents?type=${t.value}` : "/documents"}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface"
                  }`}
                >
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <form role="search" className="relative">
        {type ? <input type="hidden" name="type" value={type} /> : null}
        <label htmlFor="q" className="sr-only">
          ค้นหาเลขที่เอกสาร
        </label>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={20} />
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="ค้นหาเลขที่ เช่น INV-2569-0001"
          className="block min-h-12 w-full rounded-xl border border-border bg-surface py-2 pl-10 pr-4"
        />
      </form>

      {docs.length ? (
        <DocumentList docs={docs} today={todayInBangkok()} />
      ) : q ? (
        <EmptyState icon={<Search size={40} />} title="ไม่พบเอกสาร" description={`ไม่มีเอกสารที่ตรงกับ "${q}"`} />
      ) : (
        <EmptyState
          icon={<FileText size={40} />}
          title="ยังไม่มีเอกสาร"
          description="สร้างใบแจ้งหนี้พร้อม QR พร้อมเพย์ ให้ลูกค้าสแกนจ่ายได้ทันที"
          action={<ButtonLink href={`/documents/new?type=${type ?? "invoice"}`}>สร้างเอกสารแรก</ButtonLink>}
        />
      )}
    </div>
  );
}

export default function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="เอกสาร"
        action={
          <ButtonLink href="/documents/new?type=invoice">
            <Plus aria-hidden size={20} /> สร้าง
          </ButtonLink>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Documents searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
