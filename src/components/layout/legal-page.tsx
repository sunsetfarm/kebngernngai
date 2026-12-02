import Link from "next/link";
import type { ReactNode } from "react";
import { AppLogo } from "./logo";
import { Alert } from "@/components/ui/card";
import { SiteFooter } from "./site-footer";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <>
      <main
        id="main"
        className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-5 py-8"
      >
        <Link href="/">
          <AppLogo />
        </Link>
        <h1 className="text-2xl font-bold">{title}</h1>
        <Alert tone="warning">
          <strong>ร่างเอกสาร:</strong> ข้อความนี้เป็นตัวอย่างเบื้องต้น
          ต้องให้ผู้เชี่ยวชาญด้านกฎหมายตรวจสอบก่อนเปิดใช้งานจริง
        </Alert>
        <p className="text-sm text-muted">ปรับปรุงล่าสุด: {updated}</p>
        <div className="space-y-5 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
