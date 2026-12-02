import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export function PageHeader({
  title,
  back,
  action,
  subtitle,
}: {
  title: string;
  back?: { href: string; label: string };
  action?: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <div className="space-y-1">
      {back ? (
        <Link href={back.href} className="-ml-1 inline-flex min-h-11 items-center gap-1 text-primary">
          <ChevronLeft aria-hidden size={20} /> {back.label}
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle ? <div className="text-muted">{subtitle}</div> : null}
        </div>
        {action}
      </div>
    </div>
  );
}
