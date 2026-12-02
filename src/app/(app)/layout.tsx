import Link from "next/link";
import { AppLogo } from "@/components/layout/logo";
import { Suspense } from "react";
import { BottomNav, NavList } from "@/components/layout/bottom-nav";
import { BillingBanner } from "@/components/billing-banner";

/**
 * โครงหน้าภายในแอป: มือถือใช้แถบเมนูล่าง จอใหญ่ใช้เมนูด้านซ้าย
 * การตรวจ login อยู่ในแต่ละหน้า (requireOnboardedBusiness) ภายใน Suspense
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur md:hidden">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4">
          <Link href="/dashboard">
            <AppLogo />
          </Link>
        </div>
      </header>
      <aside className="hidden w-60 shrink-0 space-y-6 border-r border-border bg-surface p-4 md:block">
        <Link href="/dashboard" className="block px-2">
          <AppLogo />
        </Link>
        <Suspense fallback={<NavList pathname="" />}>
          <BottomNav />
        </Suspense>
      </aside>
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-5 md:pb-10 md:pt-8">
        <Suspense fallback={null}>
          <BillingBanner />
        </Suspense>
        {children}
      </main>
      <div className="md:hidden">
        <Suspense fallback={<NavList pathname="" />}>
          <BottomNav />
        </Suspense>
      </div>
    </div>
  );
}
