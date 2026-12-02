import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { InfoPage } from "@/components/layout/info-page";
import { APP_NAME, CONTACT } from "@/config/app";

export const metadata: Metadata = {
  title: "ติดต่อเรา",
  description: `ช่องทางติดต่อทีม ${APP_NAME}`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <InfoPage title="ติดต่อเรา">
      {CONTACT.email ? (
        <p className="flex items-center gap-2">
          <Mail aria-hidden size={20} className="text-primary" />
          อีเมล:{" "}
          <a className="font-semibold text-primary underline" href={`mailto:${CONTACT.email}`}>
            {CONTACT.email}
          </a>
        </p>
      ) : (
        <p className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-3">กำลังจัดเตรียมช่องทางติดต่อ</p>
      )}
      {CONTACT.operatorName ? <p>ผู้ให้บริการ: {CONTACT.operatorName}</p> : null}
      <section className="space-y-2">
        <h2>เรื่องที่ติดต่อได้</h2>
        <ul>
          <li>ปัญหาการใช้งาน หรือพบข้อผิดพลาด</li>
          <li>การชำระค่าแพ็กเกจ ใบเสร็จ และการคืนเงิน</li>
          <li>ขอใช้สิทธิเกี่ยวกับข้อมูลส่วนบุคคล (ส่งออก/ลบข้อมูลทำได้เองที่ ตั้งค่า &gt; บัญชีและข้อมูลส่วนตัว)</li>
        </ul>
      </section>
      <p className="text-sm text-muted">
        ถ้าเป็นเรื่องการจ่ายเงินระหว่างคุณกับลูกค้า (เช่น ยอดไม่ตรง) กรุณาติดต่อกันโดยตรง เพราะเงินโอนเข้าบัญชีของร้านโดยตรง
      </p>
    </InfoPage>
  );
}
