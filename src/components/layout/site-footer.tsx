import Link from "next/link";
import { APP_NAME } from "@/config/app";

const LINKS = [
  { href: "/about", label: "เกี่ยวกับเรา" },
  { href: "/contact", label: "ติดต่อเรา" },
  { href: "/refund", label: "นโยบายการคืนเงิน" },
  { href: "/privacy", label: "นโยบายความเป็นส่วนตัว" },
  { href: "/terms", label: "ข้อตกลงการใช้งาน" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-5xl space-y-4 px-5 py-8 text-sm">
        <nav aria-label="ลิงก์ท้ายเว็บ">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-muted underline-offset-4 hover:text-foreground hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-muted">
          {APP_NAME} เป็นเครื่องมือช่วยออกเอกสารและจดบันทึกการรับเงิน ไม่ใช่ระบบ e-Tax Invoice และไม่ใช่คำแนะนำด้านภาษี
        </p>
      </div>
    </footer>
  );
}
