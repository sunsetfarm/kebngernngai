export interface FormState {
  errors?: Record<string, string>;
  message?: string;
  /** ค่าที่ผู้ใช้กรอกไว้ ส่งกลับไปแสดงซ้ำเมื่อบันทึกไม่ผ่าน (React ล้างฟอร์มหลัง action เสมอ) */
  values?: Record<string, string>;
}

/** เก็บค่าข้อความทั้งหมดในฟอร์ม (ไม่รวมไฟล์) */
export function formValues(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}
