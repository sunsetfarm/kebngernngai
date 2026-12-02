import { APP_TIME_ZONE } from "@/config/app";

/** "YYYY-MM" ของ timestamp ตามเวลาไทย */
export function bangkokMonthKey(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit" }).format(d);
}

/** "YYYY-MM-DD" ของ timestamp ตามเวลาไทย */
export function bangkokDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** ย้อนหลัง n เดือน นับเดือนปัจจุบันด้วย เรียงเก่า -> ใหม่ เช่น ["2026-07", ..., "2026-12"] */
export function lastMonthKeys(todayIso: string, n: number): string[] {
  const [y, m] = todayIso.split("-").map(Number);
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const idx = y * 12 + (m - 1) - i;
    keys.push(`${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`);
  }
  return keys;
}

/** จุดเริ่มต้นของเดือน (เวลาไทย) เป็น ISO timestamp สำหรับ query */
export function monthStartIso(monthKey: string): string {
  return `${monthKey}-01T00:00:00+07:00`;
}

const MONTH_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const MONTH_LONG = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

/** "2026-12" -> "ธ.ค." หรือ "ธันวาคม 2569" */
export function monthLabel(monthKey: string, style: "short" | "long" = "short"): string {
  const [y, m] = monthKey.split("-").map(Number);
  return style === "short" ? MONTH_SHORT[m - 1] : `${MONTH_LONG[m - 1]} ${y + 543}`;
}
