import { expect, test } from "@playwright/test";
import { businessIdOf, setPlan, signUpAndOnboard, sql } from "./helpers";

test("แพ็กเกจฟรี: โควตาเอกสาร 10 ฉบับ/เดือน, หน้าแพ็กเกจ, แจ้งเตือนพร้อมเพย์ใกล้หมดอายุ", async ({ page }) => {
  const email = await signUpAndOnboard(page, "ร้านโควตา");
  const bizId = await businessIdOf(email);

  // หน้าแพ็กเกจ
  await page.goto("/settings");
  await page.getByRole("link", { name: /แพ็กเกจ: ฟรี/ }).click();
  await expect(page.getByRole("heading", { name: "แพ็กเกจ" })).toBeVisible();
  await expect(page.getByText("0 / 10")).toBeVisible();
  await expect(page.getByText("พร้อมเพย์ จ่ายล่วงหน้า 1 ปี")).toBeVisible();
  await expect(page.getByText(/ไม่มีการตัดเงินซ้ำ/)).toBeVisible();
  // ห้ามเขียนว่าพร้อมเพย์ "ตัดอัตโนมัติ"
  const ppText = await page.getByRole("button", { name: /พร้อมเพย์/ }).innerText();
  expect(ppText).not.toContain("ตัดอัตโนมัติ");
  expect(ppText).not.toContain("ตัดบัตร");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  // ใช้ไป 10 ใบแล้ว (จำลองด้วย SQL)
  for (let i = 0; i < 10; i++) {
    await sql(
      "insert into public.documents (business_id, type, status, number, issue_date) values ($1, 'quotation', 'draft', $2, current_date)",
      [bizId, `E2E-${i}`],
    );
  }
  await page.goto("/documents/new?type=invoice");
  await expect(page.getByText(/เดือนนี้ครบแล้ว/).first()).toBeVisible();
  await page.getByLabel("ชื่อสินค้า / บริการ").fill("งานเกินโควตา");
  await page.getByLabel("ราคา/หน่วย (บาท)").fill("100");
  await page.getByRole("button", { name: /บันทึกใบแจ้งหนี้/ }).click();
  // server/ฐานข้อมูลปฏิเสธจริง ไม่ใช่แค่ซ่อนปุ่ม
  await expect(page.getByRole("alert").filter({ hasText: "เดือนนี้ครบแล้ว" }).last()).toBeVisible();
  expect(page.url()).toContain("/documents/new");

  // จ่ายพร้อมเพย์ล่วงหน้า เหลือ 3 วัน -> เตือนให้สแกนจ่ายเอง และสร้างเอกสารได้
  await setPlan(email, "pro", { days: 3, method: "promptpay" });
  await page.goto("/dashboard");
  await expect(page.getByText(/Pro จะหมดอายุใน 3 วัน สแกนพร้อมเพย์เพื่อต่ออายุ/)).toBeVisible();
  await page.goto("/settings/billing");
  await expect(page.getByText(/ต้องสแกนจ่ายเองเพื่อต่ออายุ/)).toBeVisible();
  await page.goto("/documents/new?type=invoice");
  await page.getByLabel("ชื่อสินค้า / บริการ").fill("งานหลังอัปเกรด");
  await page.getByLabel("ราคา/หน่วย (บาท)").fill("100");
  await page.getByRole("button", { name: /บันทึกใบแจ้งหนี้/ }).click();
  await expect(page.getByText("บันทึกเอกสารแล้ว")).toBeVisible();

  // หมดอายุ -> กลับเป็นฟรี ข้อมูลยังอยู่
  await sql("update public.subscriptions set plan_expires_at = now() - interval '1 day' where business_id = $1", [bizId]);
  await page.goto("/documents");
  await expect(page.getByText(/Pro หมดอายุแล้ว/)).toBeVisible();
  await expect(page.getByText("E2E-0")).toBeVisible();
});
