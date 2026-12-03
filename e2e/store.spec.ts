import { expect, test } from "@playwright/test";
import { setPlan, signUpAndOnboard } from "./helpers";

test("ร้านในไบโอ: สร้างร้าน เพิ่ม/เรียง/ซ่อนบล็อก เผยแพร่ ธีม Pro และเปลี่ยนชื่อร้าน", async ({ page, browser }) => {
  const email = await signUpAndOnboard(page, "ร้านไบโอ");
  const username = `e2e-${Date.now().toString(36)}`;
  const visitor = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: "th-TH" });
  const anon = await visitor.newPage();

  // สร้างร้าน (ชื่อภาษาไทยล้วน ระบบจึงไม่เดา username ให้)
  await page.getByRole("link", { name: "ร้าน", exact: true }).click();
  await expect(page.getByRole("heading", { name: "สร้างร้านในไบโอ" })).toBeVisible();
  await page.getByLabel("ชื่อร้านในลิงก์").fill("admin");
  await page.getByRole("button", { name: "สร้างร้าน" }).click();
  await expect(page.getByText("ชื่อนี้สงวนไว้ เลือกชื่ออื่น")).toBeVisible();
  await page.getByLabel("ชื่อร้านในลิงก์").fill(`@${username.toUpperCase()}`);
  await page.getByRole("button", { name: "สร้างร้าน" }).click();
  await expect(page.getByText("สร้างร้านแล้ว")).toBeVisible();
  await expect(page.getByText(`/@${username}`).first()).toBeVisible();

  // เพิ่มบล็อก 4 ชนิด
  await page.getByRole("link", { name: "ปุ่มลิงก์" }).click();
  await page.getByLabel("ข้อความบนปุ่ม").fill("ดูผลงาน");
  await page.getByLabel("ลิงก์").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "เพิ่มบล็อก" }).click();
  await expect(page.getByText("ลิงก์ต้องขึ้นต้นด้วย https://")).toBeVisible();
  await page.getByLabel("ลิงก์").fill("example.com/works");
  await page.getByRole("button", { name: "เพิ่มบล็อก" }).click();
  await expect(page.getByText("บันทึกบล็อกแล้ว")).toBeVisible();

  await page.getByRole("link", { name: "ข้อความ / หัวข้อ" }).click();
  await page.getByLabel("หัวข้อ").fill("ยินดีต้อนรับ");
  await page.getByRole("button", { name: "เพิ่มบล็อก" }).click();
  await expect(page.getByText("บันทึกบล็อกแล้ว")).toBeVisible();

  await page.getByRole("link", { name: "วิดีโอ YouTube" }).click();
  await page.getByLabel("ลิงก์วิดีโอ YouTube").fill("https://youtu.be/dQw4w9WgXcQ");
  await page.getByLabel("ชื่อวิดีโอ").fill("คลิปแนะนำร้าน");
  await page.getByRole("button", { name: "เพิ่มบล็อก" }).click();
  await expect(page.getByText("บันทึกบล็อกแล้ว")).toBeVisible();

  await page.getByRole("link", { name: "ปุ่มขอจองงาน / ขอใบเสนอราคา" }).click();
  await page.getByLabel("ช่องทางติดต่อ").fill("0812345678");
  await page.getByRole("button", { name: "เพิ่มบล็อก" }).click();
  await expect(page.getByText("บันทึกบล็อกแล้ว")).toBeVisible();

  // เลื่อนข้อความขึ้นบนสุด และซ่อนวิดีโอ
  await page.getByRole("button", { name: "เลื่อน ยินดีต้อนรับ ขึ้น" }).click();
  await expect(page.locator("ol > li").first()).toContainText("ยินดีต้อนรับ");
  await page.getByRole("button", { name: "ซ่อน คลิปแนะนำร้าน" }).click();
  await expect(page.getByRole("button", { name: "แสดง คลิปแนะนำร้าน" })).toBeVisible();

  // ยังไม่เผยแพร่: คนอื่นเปิดไม่เจอ
  await anon.goto(`/@${username}`);
  await expect(anon.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();

  // โปรไฟล์
  await page.getByRole("link", { name: /โปรไฟล์และลิงก์โซเชียล/ }).click();
  await page.getByLabel("ชื่อร้านที่แสดง").fill("ร้านไบโอของฉัน");
  await page.getByLabel("คำอธิบายสั้นๆ").fill("รับออกแบบโลโก้และงานกราฟิก");
  await page.locator("#social_facebook").fill("facebook.com/biostore");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("บันทึกโปรไฟล์ร้านแล้ว")).toBeVisible();

  await page.getByRole("button", { name: "เผยแพร่ร้าน" }).click();
  await expect(page.getByText("เผยแพร่ร้านแล้ว")).toBeVisible();
  await expect(page.getByRole("button", { name: "ส่งทาง LINE" }).or(page.getByRole("link", { name: "ส่งทาง LINE" }))).toBeVisible();

  // หน้าร้านสาธารณะ
  await anon.goto(`/@${username}`);
  await expect(anon.getByRole("heading", { level: 1, name: "ร้านไบโอของฉัน" })).toBeVisible();
  await expect(anon).toHaveTitle(/ร้านไบโอของฉัน/);
  await expect(anon.getByText("รับออกแบบโลโก้และงานกราฟิก")).toBeVisible();
  await expect(anon.getByRole("link", { name: "Facebook" })).toHaveAttribute("href", "https://facebook.com/biostore");
  const headingsAndLinks = anon.locator("main > div > h2, main > div a, main > div h2");
  await expect(headingsAndLinks.first()).toHaveText("ยินดีต้อนรับ");
  await expect(anon.getByRole("link", { name: /ดูผลงาน/ })).toHaveAttribute("href", "https://example.com/works");
  await expect(anon.getByRole("link", { name: /ดูผลงาน/ })).toHaveAttribute("rel", /noopener/);
  await expect(anon.getByRole("link", { name: /ขอจองงาน/ })).toHaveAttribute("href", "tel:0812345678");
  await expect(anon.getByRole("button", { name: /เล่นวิดีโอ/ })).toHaveCount(0);
  await expect(anon.getByRole("link", { name: /สร้างร้านด้วย เก็บเงินง่าย/ })).toHaveAttribute("href", new RegExp(`ref=${username}`));
  expect(await anon.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  // แสดงวิดีโออีกครั้ง: โหลด player เมื่อกดเล่นเท่านั้น
  await page.getByRole("button", { name: "แสดง คลิปแนะนำร้าน" }).click();
  await expect(page.getByRole("button", { name: "ซ่อน คลิปแนะนำร้าน" })).toBeVisible();
  await anon.reload();
  await expect(anon.locator("iframe")).toHaveCount(0);
  await anon.getByRole("button", { name: "เล่นวิดีโอ คลิปแนะนำร้าน" }).click();
  await expect(anon.locator("iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);

  // ธีม: แพ็กเกจฟรีเลือกธีม Pro / ซ่อนป้ายไม่ได้
  await page.getByRole("link", { name: /ธีมและสี/ }).click();
  await expect(page.getByRole("radio", { name: /มิดไนต์/ })).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: /ซ่อนป้าย/ })).toBeDisabled();
  await page.getByRole("radio", { name: /มินิมอล/ }).check({ force: true });
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("บันทึกธีมแล้ว")).toBeVisible();

  // Pro: ใช้ธีม Pro และซ่อนป้ายได้
  await setPlan(email, "pro");
  await page.getByRole("link", { name: /ธีมและสี/ }).click();
  await page.getByRole("radio", { name: /มิดไนต์/ }).check({ force: true });
  await page.getByRole("radio", { name: "มืด" }).check();
  await page.getByRole("checkbox", { name: /ซ่อนป้าย/ }).check();
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("บันทึกธีมแล้ว")).toBeVisible();
  await anon.reload();
  await expect(anon.getByRole("link", { name: /สร้างร้านด้วย/ })).toHaveCount(0);
  expect(await anon.evaluate(() => getComputedStyle(document.querySelector(".store-root")!).getPropertyValue("--s-primary").trim())).toBe("#7c3aed");

  // เปลี่ยน username: ลิงก์เดิมใช้ไม่ได้
  const renamed = `${username}-x`;
  await page.getByRole("link", { name: /ชื่อร้านในลิงก์/ }).click();
  await expect(page.getByText("เปลี่ยนได้อีก 3 ครั้ง", { exact: false })).toBeVisible();
  await page.getByLabel("ชื่อร้านในลิงก์ใหม่").fill(renamed);
  await page.getByRole("button", { name: "เปลี่ยนชื่อ" }).click();
  await expect(page.getByText("เปลี่ยนชื่อร้านในลิงก์แล้ว")).toBeVisible();
  await anon.goto(`/@${username}`);
  await expect(anon.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
  await anon.goto(`/@${renamed}`);
  await expect(anon.getByRole("heading", { level: 1, name: "ร้านไบโอของฉัน" })).toBeVisible();

  // ปิดร้านชั่วคราว
  await page.getByRole("button", { name: "ปิดร้านชั่วคราว" }).click();
  await expect(page.getByText("ปิดร้านชั่วคราวแล้ว")).toBeVisible();
  await anon.reload();
  await expect(anon.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
  await visitor.close();
});
