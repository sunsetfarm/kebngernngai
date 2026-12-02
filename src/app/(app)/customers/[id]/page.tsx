import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FilePlus2, Pencil } from "lucide-react";
import { Card, EmptyState, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { DocumentList } from "@/components/document-list";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getCustomer, outstandingByCustomer } from "@/lib/data/customers";
import { listDocuments } from "@/lib/data/documents";
import { uuidSchema } from "@/lib/validation/common";
import { formatBaht } from "@/lib/money";
import { todayInBangkok } from "@/lib/date-th";

export const metadata: Metadata = { title: "ลูกค้า" };

async function Detail({ params }: { params: PageProps<"/customers/[id]">["params"] }) {
  await requireOnboardedBusiness();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const customer = await getCustomer(id);
  if (!customer) notFound();
  const [docs, owed] = await Promise.all([listDocuments({ customerId: id }), outstandingByCustomer([id])]);
  const owe = owed.get(id) ?? 0;

  const rows: [string, string | null][] = [
    ["เบอร์โทร", customer.phone],
    ["LINE ID", customer.line_id],
    ["อีเมล", customer.email],
    ["ที่อยู่", customer.address],
    ["เลขผู้เสียภาษี", customer.tax_id],
    ["โน้ต", customer.note],
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={customer.name}
        back={{ href: "/customers", label: "ลูกค้า" }}
        action={
          <ButtonLink href={`/customers/${id}/edit`} variant="secondary">
            <Pencil aria-hidden size={18} /> แก้ไข
          </ButtonLink>
        }
      />

      <Card className="space-y-1">
        <span className="text-sm text-muted">ยอดค้างจ่าย</span>
        <span className={`tabular block text-2xl font-bold ${owe > 0 ? "text-danger" : "text-accent"}`}>{formatBaht(owe)}</span>
      </Card>

      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {rows
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted">{label}</dt>
                <dd className="whitespace-pre-line">{value}</dd>
              </div>
            ))}
        </dl>
        {rows.every(([, v]) => !v) ? <p className="text-muted">ยังไม่มีข้อมูลติดต่อ</p> : null}
      </Card>

      <ButtonLink href={`/documents/new?type=invoice&customer=${id}`} size="lg">
        <FilePlus2 aria-hidden size={20} /> สร้างใบแจ้งหนี้ให้ลูกค้านี้
      </ButtonLink>

      <section className="space-y-3" aria-labelledby="docs-heading">
        <h2 id="docs-heading" className="text-lg font-semibold">
          ประวัติเอกสาร
        </h2>
        {docs.length ? (
          <DocumentList docs={docs} today={todayInBangkok()} showCustomer={false} />
        ) : (
          <EmptyState title="ยังไม่มีเอกสาร" description="เอกสารที่ออกให้ลูกค้านี้จะแสดงที่นี่" />
        )}
      </section>
    </div>
  );
}

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
