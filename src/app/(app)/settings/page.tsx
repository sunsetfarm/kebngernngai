import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PromptPayQr } from "@/components/promptpay-qr";
import { requireOnboardedBusiness } from "@/lib/auth";
import { formatPromptPayId } from "@/lib/thai-id";

export const metadata: Metadata = { title: "ตั้งค่า" };

const KIND_LABEL = { seller: "พ่อค้าแม่ค้า", freelancer: "ฟรีแลนซ์" } as const;

async function Settings() {
  const { user, business } = await requireOnboardedBusiness();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">ตั้งค่า</h1>

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">ข้อมูลร้าน</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted">ชื่อ</dt>
          <dd className="font-medium">{business.name}</dd>
          <dt className="text-muted">ประเภท</dt>
          <dd>{KIND_LABEL[business.kind]}</dd>
          <dt className="text-muted">พร้อมเพย์</dt>
          <dd className="tabular">{business.promptpay_id ? formatPromptPayId(business.promptpay_id) : "-"}</dd>
          <dt className="text-muted">ที่อยู่</dt>
          <dd>{business.address ?? "-"}</dd>
          <dt className="text-muted">อีเมล</dt>
          <dd>{user.email ?? "-"}</dd>
        </dl>
        <p className="text-sm text-muted">หน้าแก้ไขข้อมูลร้านจะเปิดให้ใช้ในเฟสถัดไป</p>
      </Card>

      {business.promptpay_id ? (
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">QR รับเงินของคุณ</h2>
          <PromptPayQr promptPayId={business.promptpay_id} accountName={business.name} />
        </Card>
      ) : null}

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">บัญชี</h2>
        <nav className="flex flex-col gap-2 text-primary underline">
          <Link href="/terms">ข้อตกลงการใช้งาน</Link>
          <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link>
        </nav>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary" size="lg">
            <LogOut aria-hidden size={20} /> ออกจากระบบ
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Settings />
    </Suspense>
  );
}
