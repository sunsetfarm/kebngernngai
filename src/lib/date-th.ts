import { APP_TIME_ZONE } from "@/config/app";

/**
 * วันที่ในฐานข้อมูลเก็บเป็น ค.ศ./UTC เสมอ
 * แปลงเป็นรูปแบบไทย ปี พ.ศ. ตอนแสดงผลเท่านั้น
 */

const shortDate = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: APP_TIME_ZONE,
});

const shortDateUtc = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dateTime = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: APP_TIME_ZONE,
});

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "2026-12-02" (คอลัมน์ date) หรือ timestamp -> "2 ธ.ค. 2569"
 * คอลัมน์ date ไม่มีเขตเวลา จึงแสดงตามปฏิทินตรงๆ ไม่เลื่อนวัน
 */
export function formatThaiDate(value: string | Date): string {
  if (typeof value === "string" && DATE_ONLY.test(value)) {
    return shortDateUtc.format(new Date(`${value}T00:00:00Z`));
  }
  return shortDate.format(typeof value === "string" ? new Date(value) : value);
}

/** timestamp -> "2 ธ.ค. 2569 14:05" (เวลาไทย) */
export function formatThaiDateTime(value: string | Date): string {
  return dateTime.format(typeof value === "string" ? new Date(value) : value);
}

/** ปี ค.ศ. -> ปี พ.ศ. */
export function toBuddhistYear(gregorianYear: number): number {
  return gregorianYear + 543;
}

/** วันที่วันนี้ตามเวลาไทย ในรูปแบบ "YYYY-MM-DD" (ใช้กับคอลัมน์ date) */
export function todayInBangkok(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts;
}
