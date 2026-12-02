import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/legal-page";
import { APP_NAME } from "@/config/app";

export const metadata: Metadata = { title: "ข้อตกลงการใช้งาน" };

// TODO(เจ้าของระบบ): ให้ผู้เชี่ยวชาญด้านกฎหมายตรวจก่อนใช้จริง
export default function TermsPage() {
  return (
    <LegalPage title="ข้อตกลงการใช้งาน" updated="ร่าง (ยังไม่มีผลบังคับใช้)">
      <section>
        <h2>บริการของเรา</h2>
        <p>
          {APP_NAME} เป็นเครื่องมือช่วยออกเอกสาร (ใบเสนอราคา ใบแจ้งหนี้ ใบเสร็จ) และจดบันทึกการรับเงิน
          ไม่ใช่คำแนะนำด้านภาษี และไม่ใช่ระบบใบกำกับภาษีอิเล็กทรอนิกส์ (e-Tax Invoice)
        </p>
      </section>
      <section>
        <h2>ความรับผิดชอบของผู้ใช้</h2>
        <ul>
          <li>ตรวจความถูกต้องของข้อมูลและยอดเงินในเอกสารก่อนส่งให้ลูกค้า</li>
          <li>ตรวจยอดเงินเข้าบัญชีจริงก่อนกด &quot;ยืนยันรับเงินแล้ว&quot;</li>
          <li>ใช้บริการตามกฎหมาย และไม่ใช้เพื่อหลอกลวงผู้อื่น</li>
        </ul>
      </section>
      <section>
        <h2>แพ็กเกจและการชำระเงิน</h2>
        <p>TODO: รายละเอียดแพ็กเกจ การต่ออายุ และนโยบายการคืนเงิน (จะเพิ่มพร้อมระบบแพ็กเกจ)</p>
      </section>
    </LegalPage>
  );
}
