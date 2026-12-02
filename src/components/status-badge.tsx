import { STATUS_LABEL, type DisplayStatus } from "@/lib/documents/types";

const TONE: Record<DisplayStatus, string> = {
  draft: "bg-surface-muted text-muted",
  sent: "bg-primary-soft text-primary",
  viewed: "bg-primary-soft text-primary",
  partially_paid: "bg-warning-soft text-warning",
  paid: "bg-accent-soft text-accent",
  overdue: "bg-danger-soft text-danger",
  cancelled: "bg-surface-muted text-muted line-through",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-sm font-medium ${TONE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
