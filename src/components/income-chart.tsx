import { formatBaht } from "@/lib/money";
import { monthLabel } from "@/lib/reports/months";

/**
 * กราฟแท่งรายรับรายเดือน (ซีรีส์เดียว สีเดียว ไม่ต้องมี legend)
 * แตะ/โฟกัส/ชี้ที่แท่งเพื่อดูยอด และมีตารางให้ screen reader
 */
export function IncomeChart({ data }: { data: { month: string; received_satang: number }[] }) {
  const max = Math.max(...data.map((d) => d.received_satang), 1);
  const last = data.length - 1;
  return (
    <figure className="space-y-2">
      <figcaption className="font-semibold">รายรับ 6 เดือนล่าสุด</figcaption>
      <div className="flex h-40 items-end gap-2 border-b border-border pt-6" aria-hidden>
        {data.map((d, i) => {
          const h = d.received_satang ? Math.max(3, Math.round((d.received_satang / max) * 100)) : 0;
          return (
            <div key={d.month} tabIndex={-1} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              <span
                className={`pointer-events-none absolute -top-1 z-10 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background ${
                  i === last ? "hidden" : "hidden group-hover:block group-focus:block"
                }`}
                style={{ bottom: `calc(${h}% + 6px)`, top: "auto" }}
              >
                {formatBaht(d.received_satang)}
              </span>
              {i === last && d.received_satang ? (
                <span className="tabular mb-1 self-end whitespace-nowrap text-xs font-semibold">{formatBaht(d.received_satang)}</span>
              ) : null}
              <div
                className={`w-full max-w-10 rounded-t ${i === last ? "bg-primary" : "bg-primary/55"}`}
                style={{ height: `${h}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 text-center text-xs text-muted" aria-hidden>
        {data.map((d) => (
          <span key={d.month} className="flex-1">
            {monthLabel(d.month)}
          </span>
        ))}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">ดูเป็นตาราง</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-normal">เดือน</th>
              <th className="py-1 text-right font-normal">รับเงิน</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month} className="border-t border-border">
                <td className="py-1">{monthLabel(d.month, "long")}</td>
                <td className="tabular py-1 text-right">{formatBaht(d.received_satang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
