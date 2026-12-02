import { expect, test } from "@playwright/test";
import { businessIdOf, signUpAndOnboard, sql } from "./helpers";

test("landing page: หัวข้อ ราคา FAQ ลิงก์นโยบาย และไม่ล้นจอ 360px", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "รู้ทันทีว่าใครยังไม่จ่ายเงินคุณ" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ราคา" })).toBeVisible();
  await expect(page.getByText("฿149.00")).toBeVisible();
  await expect(page.getByText(/฿1,290\.00\/ปี/)).toBeVisible();
  await expect(page.getByRole("img", { name: /หน้าแรกแสดงยอดรับเงินเดือนนี้/ }).first()).toBeVisible();
  await page.getByText("จ่ายค่า Pro ด้วยพร้อมเพย์ได้ไหม").click();
  await expect(page.getByText(/พร้อมเพย์ไม่มีการตัดเงินอัตโนมัติ/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  for (const [name, heading] of [
    ["เกี่ยวกับเรา", "เกี่ยวกับเรา"],
    ["ติดต่อเรา", "ติดต่อเรา"],
    ["นโยบายการคืนเงิน", "นโยบายการยกเลิกและคืนเงิน"],
    ["นโยบายความเป็นส่วนตัว", "นโยบายความเป็นส่วนตัว"],
  ]) {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }

  // SEO
  const html = await (await page.request.get("/")).text();
  expect(html).toContain('property="og:image"');
  expect(html).toContain('<link rel="canonical"');
  const og = await page.request.get("/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/refund");
  const robots = await (await page.request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /p/");
});

test("PDPA: ส่งออกข้อมูลเป็น JSON และลบบัญชีพร้อมข้อมูลทั้งหมด", async ({ page }) => {
  const email = await signUpAndOnboard(page, "ร้านจะลบ");
  const bizId = await businessIdOf(email);
  await sql("insert into public.customers (business_id, name) values ($1, 'ลูกค้าส่งออก')", [bizId]);

  await page.goto("/settings");
  await page.getByRole("link", { name: /บัญชีและข้อมูลส่วนตัว/ }).click();
  const res = await page.request.get("/settings/export");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toContain("attachment");
  const data = await res.json();
  expect(data.business.name).toBe("ร้านจะลบ");
  expect(data.customers.map((c: { name: string }) => c.name)).toContain("ลูกค้าส่งออก");
  expect(data.account.email).toBe(email);

  await page.getByRole("button", { name: "ลบบัญชีและข้อมูลทั้งหมด" }).click();
  await page.getByLabel('พิมพ์ "ร้านจะลบ" เพื่อยืนยัน').fill("ผิด");
  await page.getByRole("button", { name: "ลบถาวร" }).click();
  await expect(page.getByText('พิมพ์ "ร้านจะลบ" ให้ตรงเพื่อยืนยัน')).toBeVisible();
  await page.getByLabel('พิมพ์ "ร้านจะลบ" เพื่อยืนยัน').fill("ร้านจะลบ");
  await page.getByRole("button", { name: "ลบถาวร" }).click();
  await expect(page.getByText("ลบบัญชีและข้อมูลทั้งหมดเรียบร้อยแล้ว")).toBeVisible();

  expect(await sql("select 1 from public.businesses where id = $1", [bizId])).toHaveLength(0);
  expect(await sql("select 1 from public.customers where business_id = $1", [bizId])).toHaveLength(0);
  expect(await sql("select 1 from auth.users where email = $1", [email])).toHaveLength(0);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
