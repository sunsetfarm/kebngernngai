import Link from "next/link";
import type { ReactNode } from "react";
import { AppLogo } from "./logo";
import { SiteFooter } from "./site-footer";
import { Alert } from "@/components/ui/card";

/** หน้าข้อมูลทั่วไป (เกี่ยวกับ/ติดต่อ/นโยบาย) */
export function InfoPage({ title, draft, children }: { title: string; draft?: boolean; children: ReactNode }) {
  return (
    <>
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-5 py-8">
        <Link href="/" className="inline-block">
          <AppLogo />
        </Link>
        <h1 className="text-2xl font-bold">{title}</h1>
        {draft ? (
          <Alert tone="warning">
            <strong>ร่างเอกสาร:</strong> ข้อความนี้เป็นตัวอย่างเบื้องต้น ต้องให้ผู้เชี่ยวชาญตรวจสอบก่อนเปิดใช้งานจริง
          </Alert>
        ) : null}
        <div className="space-y-5 leading-relaxed [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
