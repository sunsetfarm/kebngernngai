import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** ดึงลิงก์ magic link ล่าสุดของอีเมลนี้จาก Mailpit (กล่องอีเมลทดสอบของ Supabase ในเครื่อง) */
export async function getMagicLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const data = (await res.json()) as { messages?: { ID: string }[] };
    const id = data.messages?.[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { HTML: string; Text: string };
      const match = /href="([^"]+\/auth\/v1\/verify[^"]+)"/.exec(msg.HTML) ?? /(http\S+\/auth\/v1\/verify\S+)/.exec(msg.Text);
      if (match) return match[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`ไม่พบอีเมล magic link ของ ${email}`);
}

/** ดึงรหัสตัวเลขในอีเมลเข้าสู่ระบบล่าสุดของอีเมลนี้ */
export async function getEmailCode(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const data = (await res.json()) as { messages?: { ID: string }[] };
    const id = data.messages?.[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
      const match = /\b(\d{6})\b/.exec(msg.Text);
      if (match) return match[1];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`ไม่พบรหัสในอีเมลของ ${email}`);
}

export async function signInWithMagicLink(page: Page, email: string, next = "/dashboard") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("อีเมล").fill(email);
  await page.getByRole("button", { name: "รับลิงก์เข้าสู่ระบบ" }).click();
  await expect(page.getByRole("heading", { name: "เช็กอีเมลของคุณ" })).toBeVisible();
  const link = await getMagicLink(email);
  await page.goto(link);
}

/** สมัครผู้ใช้ใหม่และทำ onboarding ให้เสร็จ */
export async function signUpAndOnboard(page: Page, shopName = "ร้านทดสอบ") {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await signInWithMagicLink(page, email);
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("ชื่อร้าน / ชื่อผู้ทำงาน").fill(shopName);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByText("ฟรีแลนซ์", { exact: true }).click();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByLabel("หมายเลขพร้อมเพย์").fill("0812345678");
  await page.getByRole("button", { name: "เริ่มใช้งาน" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  return email;
}
