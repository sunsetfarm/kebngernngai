"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Home, Settings, Store, Users } from "lucide-react";

const ITEMS = [
  { href: "/dashboard", label: "หน้าแรก", icon: Home },
  { href: "/documents", label: "เอกสาร", icon: FileText },
  { href: "/customers", label: "ลูกค้า", icon: Users },
  { href: "/store", label: "ร้าน", icon: Store },
  { href: "/settings", label: "ตั้งค่า", icon: Settings },
] as const;

/** เมนูที่ไฮไลต์หน้าปัจจุบัน (ต้องอยู่ใน Suspense เพราะอ่าน URL) */
export function BottomNav() {
  return <NavList pathname={usePathname()} />;
}

/** เมนูแบบไม่มีไฮไลต์ ใช้เป็น fallback ระหว่างรอ URL */
export function NavList({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-2xl md:flex-col md:gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl text-sm md:min-h-12 md:flex-row md:justify-start md:gap-3 md:px-4 md:text-base ${
                  active ? "font-semibold text-primary md:bg-primary-soft" : "text-muted hover:text-foreground"
                }`}
              >
                <Icon aria-hidden size={24} strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
