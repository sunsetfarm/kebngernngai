/** อ่านปีจาก query (?year=2026) ถ้าไม่ถูกต้องใช้ปีปัจจุบัน */
export function parseReportYear(value: unknown, today: string): number {
  const current = Number(today.slice(0, 4));
  const y = typeof value === "string" && /^\d{4}$/.test(value) ? Number(value) : current;
  return y >= 2000 && y <= current ? y : current;
}
