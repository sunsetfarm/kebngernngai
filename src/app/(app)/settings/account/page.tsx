import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = { title: "บัญชีและข้อมูลส่วนตัว" };

async function Account() {
  const { user, business } = await requireOnboardedBusiness();
  return (
    <div className="space-y-5">
      <PageHeader title="บัญชีและข้อมูลส่วนตัว" back={{ href: "/settings", label: "ตั้งค่า" }} />
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">ส่งออกข้อมูลของคุณ</h2>
        <p className="text-muted">
          ดาวน์โหลดข้อมูลทั้งหมด (ร้าน ลูกค้า เอกสาร การรับเงิน ประวัติ) เป็นไฟล์ JSON เก็บไว้หรือย้ายไปใช้ที่อื่นได้
          ส่วนเอกสารแต่ละใบดาวน์โหลดเป็น PDF ได้จากหน้าเอกสาร
        </p>
        <a href="/settings/export" download className={buttonClass("secondary", "md", "w-full")}>
          <Download aria-hidden size={18} /> ดาวน์โหลดข้อมูลทั้งหมด
        </a>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">ลบบัญชี</h2>
        <p className="text-muted">
          บัญชี {user.email} และข้อมูลทั้งหมดของ {business.name} จะถูกลบถาวร แนะนำให้ส่งออกข้อมูลก่อน อ่านเพิ่มเติมใน{" "}
          <Link href="/privacy" className="text-primary underline">
            นโยบายความเป็นส่วนตัว
          </Link>
        </p>
        <DeleteAccountForm confirmText={business.name} />
      </Card>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Account />
    </Suspense>
  );
}
