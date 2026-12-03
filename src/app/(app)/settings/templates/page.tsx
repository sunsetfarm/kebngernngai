import type { Metadata } from "next";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { Card, EmptyState, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { listItemTemplates } from "@/lib/data/documents";
import { formatBaht } from "@/lib/money";
import { deleteItemTemplate } from "../actions";
import { AddTemplateForm } from "./add-template-form";

export const metadata: Metadata = { title: "รายการใช้บ่อย" };

async function Templates() {
  await requireOnboardedBusiness();
  const templates = await listItemTemplates();
  return templates.length ? (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
      {templates.map((t) => (
        <li key={t.id} className="flex items-center gap-3 px-4 py-2">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{t.name}</div>
            <div className="tabular text-sm text-muted">
              {formatBaht(t.unit_price_satang)}
              {t.unit ? ` / ${t.unit}` : ""}
            </div>
          </div>
          <form action={deleteItemTemplate}>
            <input type="hidden" name="id" value={t.id} />
            <button type="submit" aria-label={`ลบ ${t.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-danger hover:bg-danger-soft">
              <Trash2 aria-hidden size={20} />
            </button>
          </form>
        </li>
      ))}
    </ul>
  ) : (
    <EmptyState title="ยังไม่มีรายการใช้บ่อย" description="เพิ่มสินค้าหรือบริการที่ขายประจำ แล้วเลือกใส่ในเอกสารได้ในคลิกเดียว" />
  );
}

export default function TemplatesPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="รายการใช้บ่อย" back={{ href: "/settings", label: "ตั้งค่า" }} />
      <Card>
        <Suspense fallback={null}>
          <AddTemplateGate />
        </Suspense>
      </Card>
      <Suspense fallback={<PageSkeleton />}>
        <Templates />
      </Suspense>
    </div>
  );
}

async function AddTemplateGate() {
  await requireOnboardedBusiness();
  return <AddTemplateForm />;
}
