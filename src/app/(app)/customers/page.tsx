import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus, Search, Users } from "lucide-react";
import { Alert, EmptyState, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { listCustomers, outstandingByCustomer } from "@/lib/data/customers";
import { formatBaht } from "@/lib/money";

export const metadata: Metadata = { title: "ลูกค้า" };

async function CustomerList({ searchParams }: { searchParams: PageProps<"/customers">["searchParams"] }) {
  await requireOnboardedBusiness();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const [customers, owed] = await Promise.all([listCustomers(q), outstandingByCustomer()]);

  return (
    <div className="space-y-4">
      {sp.deleted === "1" ? <Alert tone="success">ลบลูกค้าแล้ว</Alert> : null}
      <form role="search" className="relative">
        <label htmlFor="q" className="sr-only">
          ค้นหาลูกค้า
        </label>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={20} />
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="ค้นหาชื่อ เบอร์ หรือ LINE ID"
          className="block min-h-12 w-full rounded-xl border border-border bg-surface py-2 pl-10 pr-4"
        />
      </form>

      {customers.length === 0 ? (
        q ? (
          <EmptyState icon={<Search size={40} />} title="ไม่พบลูกค้า" description={`ไม่มีลูกค้าที่ตรงกับ "${q}"`} />
        ) : (
          <EmptyState
            icon={<Users size={40} />}
            title="ยังไม่มีลูกค้า"
            description="เพิ่มลูกค้าไว้ แล้วออกเอกสารให้ได้เร็วขึ้นโดยไม่ต้องกรอกซ้ำ"
            action={<ButtonLink href="/customers/new">เพิ่มลูกค้าคนแรก</ButtonLink>}
          />
        )
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {customers.map((c) => {
            const owe = owed.get(c.id) ?? 0;
            return (
              <li key={c.id}>
                <Link href={`/customers/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-muted">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{c.name}</div>
                    <div className="truncate text-sm text-muted">
                      {[c.phone, c.line_id ? `LINE: ${c.line_id}` : null].filter(Boolean).join(" · ") || "ไม่มีข้อมูลติดต่อ"}
                    </div>
                  </div>
                  {owe > 0 ? (
                    <span className="tabular shrink-0 text-right text-sm">
                      <span className="block text-muted">ค้าง</span>
                      <span className="font-semibold text-danger">{formatBaht(owe)}</span>
                    </span>
                  ) : null}
                  <ChevronRight aria-hidden size={18} className="shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function CustomersPage({ searchParams }: PageProps<"/customers">) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="ลูกค้า"
        action={
          <ButtonLink href="/customers/new">
            <Plus aria-hidden size={20} /> เพิ่ม
          </ButtonLink>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <CustomerList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
