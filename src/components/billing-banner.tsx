import Link from "next/link";
import { getMySubscription } from "@/lib/billing/subscription";
import { billingNotice } from "@/lib/billing/plan";

/** แจ้งเตือนเรื่องแพ็กเกจบนทุกหน้าในแอป (ตัดบัตรไม่สำเร็จ / ใกล้หมดอายุ / หมดอายุแล้ว) */
export async function BillingBanner() {
  const notice = billingNotice(await getMySubscription());
  if (!notice) return null;
  let text: string;
  let tone = "bg-warning-soft border-warning/40";
  switch (notice.kind) {
    case "payment_failed":
      text = "ตัดบัตรค่าแพ็กเกจ Pro ไม่สำเร็จ กรุณาอัปเดตบัตร";
      tone = "bg-danger-soft border-danger/40";
      break;
    case "expiring":
      text = notice.renewManually
        ? `Pro จะหมดอายุใน ${notice.days} วัน สแกนพร้อมเพย์เพื่อต่ออายุ (พร้อมเพย์ไม่ตัดเงินอัตโนมัติ)`
        : `Pro จะหมดอายุใน ${notice.days} วัน`;
      break;
    case "expired":
      text = "Pro หมดอายุแล้ว ตอนนี้ใช้แพ็กเกจฟรี ข้อมูลทั้งหมดยังอยู่ครบ";
      tone = "bg-surface-muted border-border";
      break;
  }
  return (
    <Link
      href="/settings/billing"
      role="status"
      className={`mb-4 block rounded-xl border px-4 py-3 text-sm font-medium ${tone}`}
    >
      {text} <span className="underline">จัดการแพ็กเกจ</span>
    </Link>
  );
}
