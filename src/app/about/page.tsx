import type { Metadata } from "next";
import { InfoPage } from "@/components/layout/info-page";
import { APP_NAME } from "@/config/app";

export const metadata: Metadata = {
  title: "เกี่ยวกับเรา",
  description: `${APP_NAME} ช่วยแม่ค้าออนไลน์และฟรีแลนซ์ออกใบแจ้งหนี้ และตามเก็บเงินผ่านพร้อมเพย์ได้ในที่เดียว`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <InfoPage title="เกี่ยวกับเรา">
      <p>
        {APP_NAME} ทำขึ้นสำหรับแม่ค้า พ่อค้าออนไลน์ และฟรีแลนซ์ ที่ขายของหรือรับงานผ่าน LINE, Facebook หรือ TikTok
        แล้วต้องคอยจดยอดค้างในแชตหรือสมุด จนเงินตกหล่น หรือรู้สึกเกรงใจเวลาต้องทวงเงินลูกค้า
      </p>
      <section className="space-y-2">
        <h2>สิ่งที่เราตั้งใจ</h2>
        <ul>
          <li>ออกใบเสนอราคา ใบแจ้งหนี้ ใบเสร็จ ที่ดูเป็นมืออาชีพได้จากมือถือ</li>
          <li>ลูกค้าสแกน QR พร้อมเพย์จ่ายได้ทันที และส่งสลิปกลับมาในลิงก์เดียว</li>
          <li>เห็นชัดว่าใครยังไม่จ่าย และมีข้อความทวงเงินที่สุภาพให้ใช้</li>
          <li>สรุปรายรับไว้ช่วยเตรียมข้อมูลตอนยื่นภาษี</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>สิ่งที่ {APP_NAME} ไม่ใช่</h2>
        <ul>
          <li>ไม่ใช่ระบบ e-Tax Invoice และเอกสารที่ออกไม่ใช่ใบกำกับภาษีอิเล็กทรอนิกส์</li>
          <li>ไม่ใช่คำแนะนำด้านภาษี ควรตรวจสอบกับนักบัญชีหรือกรมสรรพากร</li>
          <li>ไม่ได้รับเงินแทนคุณ เงินโอนเข้าบัญชีพร้อมเพย์ของคุณโดยตรง และไม่ได้ตรวจสลิปกับธนาคาร</li>
        </ul>
      </section>
    </InfoPage>
  );
}
