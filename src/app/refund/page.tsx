import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/layout/info-page";
import { APP_NAME } from "@/config/app";

export const metadata: Metadata = {
  title: "นโยบายการคืนเงิน",
  description: `นโยบายการยกเลิกและคืนเงินค่าแพ็กเกจ ${APP_NAME} Pro`,
  alternates: { canonical: "/refund" },
};

export default function RefundPage() {
  return (
    <InfoPage title="นโยบายการยกเลิกและคืนเงิน" draft>
      <p>นโยบายนี้ใช้กับค่าแพ็กเกจ Pro ที่ชำระให้ {APP_NAME} เท่านั้น ไม่เกี่ยวกับเงินที่ลูกค้าของคุณโอนเข้าบัญชีของคุณ</p>
      <section className="space-y-2">
        <h2>แพ็กเกจที่จ่ายด้วยบัตร (ต่ออายุอัตโนมัติ)</h2>
        <ul>
          <li>ยกเลิกได้ทุกเมื่อที่ ตั้งค่า &gt; แพ็กเกจ &gt; จัดการการชำระเงินและใบเสร็จ</li>
          <li>เมื่อยกเลิก จะไม่ถูกตัดเงินรอบถัดไป และยังใช้ Pro ได้จนจบรอบที่จ่ายไว้</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>แพ็กเกจที่จ่ายด้วยพร้อมเพย์ (จ่ายล่วงหน้า)</h2>
        <ul>
          <li>เป็นการจ่ายครั้งเดียว ไม่มีการตัดเงินซ้ำ เมื่อครบกำหนดต้องสแกนจ่ายเองหากต้องการใช้ต่อ</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>การคืนเงิน</h2>
        <ul>
          <li>หากถูกเรียกเก็บเงินซ้ำหรือผิดพลาด ติดต่อเราเพื่อขอคืนเงินในส่วนที่ผิดพลาด</li>
          <li>กรณีอื่นๆ พิจารณาเป็นรายกรณี</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>ข้อมูลของคุณหลังยกเลิก</h2>
        <p>เมื่อแพ็กเกจ Pro สิ้นสุด บัญชีจะกลับเป็นแพ็กเกจฟรี ข้อมูลทั้งหมดยังอยู่ครบ เปิดดูและดาวน์โหลดได้ตามปกติ</p>
      </section>
      <p>
        ติดต่อเรื่องการคืนเงินได้ที่หน้า{" "}
        <Link href="/contact" className="text-primary underline">
          ติดต่อเรา
        </Link>
      </p>
    </InfoPage>
  );
}
