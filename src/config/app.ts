/**
 * ชื่อแอปและค่าคงที่ระดับแอป
 * เปลี่ยนชื่อแอปได้ที่นี่ที่เดียว (ชื่อชั่วคราว)
 */
export const APP_NAME = "เก็บเงินง่าย";
export const APP_TAGLINE = "ออกใบแจ้งหนี้ ตามเก็บเงินผ่าน PromptPay ในที่เดียว";
export const APP_LOCALE = "th-TH";
export const APP_TIME_ZONE = "Asia/Bangkok";
export const APP_CURRENCY = "THB";

/**
 * ข้อมูลติดต่อผู้ให้บริการ (แสดงในหน้า ติดต่อ / นโยบาย)
 * TODO(เจ้าของระบบ): ตั้ง NEXT_PUBLIC_CONTACT_EMAIL และ NEXT_PUBLIC_OPERATOR_NAME ก่อนเปิดใช้จริง
 */
export const CONTACT = {
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
  operatorName: process.env.NEXT_PUBLIC_OPERATOR_NAME || null,
};
