import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { displayStatus } from "@/lib/documents/status";
import { DOCUMENT_TYPE_LABEL } from "@/lib/documents/types";
import type { DocumentListItem } from "@/lib/data/documents";
import { formatBaht } from "@/lib/money";
import { formatThaiDate } from "@/lib/date-th";

export function DocumentList({ docs, today, showCustomer = true }: { docs: DocumentListItem[]; today: string; showCustomer?: boolean }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
      {docs.map((d) => (
        <li key={d.id}>
          <Link href={`/documents/${d.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-muted">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="font-semibold">{d.number}</span>
                <span className="text-sm text-muted">{DOCUMENT_TYPE_LABEL[d.type]}</span>
              </div>
              <div className="truncate text-sm text-muted">
                {showCustomer ? `${d.customer?.name ?? "ไม่ระบุลูกค้า"} · ` : ""}
                {formatThaiDate(d.issue_date)}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="tabular font-semibold">{formatBaht(d.amount_due_satang)}</span>
              <StatusBadge status={displayStatus(d, today)} />
            </div>
            <ChevronRight aria-hidden size={18} className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
