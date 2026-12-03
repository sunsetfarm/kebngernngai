import { expect, test } from "@playwright/test";
import { signInWithMagicLink, getEmailCode } from "./helpers";

test("หน้าที่ต้อง login จะพาไปหน้าเข้าสู่ระบบ", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByRole("heading", { name: /เข้าสู่ระบบ/ })).toBeVisible();
});

test("อีเมลผิดรูปแบบแสดงข้อความภาษาไทย", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("อีเมล").fill("not-an-email");
  await page.getByRole("button", { name: "รับลิงก์เข้าสู่ระบบ" }).click();
  await expect(page.getByText("รูปแบบอีเมลไม่ถูกต้อง")).toBeVisible();
});

test("ผู้ใช้ใหม่: magic link -> onboarding 3 ขั้น -> หน้าแรก -> ออกจากระบบ", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  await signInWithMagicLink(page, email);

  // ผู้ใช้ใหม่ต้องเข้า onboarding ก่อน
  await expect(page).toHaveURL(/\/onboarding/);

  // ขั้นที่ 1: ตรวจว่ากดถัดไปโดยไม่กรอก จะเตือน
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await expect(page.getByText("กรุณากรอกชื่อร้านหรือชื่อของคุณ")).toBeVisible();
  await expect(page.getByText("กรุณายอมรับข้อตกลง")).toBeVisible();
  await page.getByLabel("ชื่อร้าน / ชื่อผู้ทำงาน").fill("ร้านทดสอบ อี2อี");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "ถัดไป" }).click();

  // ขั้นที่ 2
  await page.getByText("ฟรีแลนซ์", { exact: true }).click();
  await page.getByRole("button", { name: "ถัดไป" }).click();

  // ขั้นที่ 3: เลขผิดต้องเตือน และ QR ยังไม่ขึ้น
  const pp = page.getByLabel("หมายเลขพร้อมเพย์");
  await pp.fill("12345");
  await expect(page.getByRole("img", { name: "QR พร้อมเพย์สำหรับสแกนจ่าย" })).toHaveCount(0);
  await pp.fill("081-234-5678");
  // หน้าจอ 360px ต้องไม่ล้นแนวนอนในขั้นที่ยาวที่สุด
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
  await expect(page.getByRole("img", { name: "QR พร้อมเพย์สำหรับสแกนจ่าย" })).toBeVisible();
  await expect(page.getByText("฿1.00", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "เริ่มใช้งาน" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText("ตั้งค่าร้านเรียบร้อย")).toBeVisible();
  await expect(page.getByRole("heading", { name: "สวัสดี ร้านทดสอบ อี2อี" })).toBeVisible();

  // ทำ onboarding เสร็จแล้ว กลับไปหน้า onboarding จะถูกพาไปหน้าแรก
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/dashboard/);

  // หน้าตั้งค่าแสดง QR และออกจากระบบได้
  await page.getByRole("link", { name: "ตั้งค่า" }).click();
  await expect(page.getByText("081-234-5678").first()).toBeVisible();
  await page.getByRole("button", { name: "ออกจากระบบ" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("หน้าจอ 360px ไม่มีแถบเลื่อนแนวนอน", async ({ page }) => {
  for (const path of ["/", "/login", "/privacy"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, path).toBe(false);
  }
});

test("เข้าสู่ระบบด้วยรหัสจากอีเมล (ไม่ต้องกดลิงก์) และไม่แสดงปุ่ม Google ถ้ายังไม่เปิด", async ({ page }) => {
  const email = `e2e-code-${Date.now()}@example.com`;
  await page.goto("/login?next=/dashboard");
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  await page.getByLabel("อีเมล").fill(email);
  await page.getByRole("button", { name: "รับลิงก์เข้าสู่ระบบ" }).click();
  await expect(page.getByRole("heading", { name: "เช็กอีเมลของคุณ" })).toBeVisible();
  await page.getByLabel("รหัสจากอีเมล").fill("000000");
  await page.getByRole("button", { name: "เข้าสู่ระบบด้วยรหัส" }).click();
  await expect(page.getByText("รหัสไม่ถูกต้องหรือหมดอายุแล้ว")).toBeVisible();
  await page.getByLabel("รหัสจากอีเมล").fill(await getEmailCode(email));
  await page.getByRole("button", { name: "เข้าสู่ระบบด้วยรหัส" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
});
