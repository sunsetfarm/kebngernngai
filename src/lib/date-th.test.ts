import { describe, expect, it } from "vitest";
import { formatThaiDate, formatThaiDateTime, toBuddhistYear, todayInBangkok } from "./date-th";

describe("วันที่ไทย พ.ศ.", () => {
  it("แปลงคอลัมน์ date โดยไม่เลื่อนวัน", () => {
    expect(formatThaiDate("2026-12-02")).toBe("2 ธ.ค. 2569");
    expect(formatThaiDate("2027-01-01")).toBe("1 ม.ค. 2570");
  });

  it("timestamp UTC แสดงเป็นเวลาไทย (ข้ามวันได้)", () => {
    // 17:30 UTC = 00:30 ของวันถัดไปที่กรุงเทพฯ
    expect(formatThaiDate("2026-12-02T17:30:00Z")).toBe("3 ธ.ค. 2569");
    expect(formatThaiDateTime("2026-12-02T07:05:00Z")).toContain("14:05");
  });

  it("แปลงปี", () => {
    expect(toBuddhistYear(2026)).toBe(2569);
  });

  it("วันนี้ตามเวลาไทย", () => {
    expect(todayInBangkok(new Date("2026-12-02T18:00:00Z"))).toBe("2026-12-03");
  });
});
