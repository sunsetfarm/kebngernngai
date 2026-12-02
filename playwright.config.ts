import { defineConfig, devices } from "@playwright/test";

/**
 * E2E เส้นทางหลัก รันกับ Supabase ในเครื่อง (ต้อง `npx supabase start` ก่อน)
 * จำลองมือถือจอ 360px ตามเป้าหมายของแอป
 * ถ้าดาวน์โหลด browser ของ Playwright ไม่ได้ ตั้ง PLAYWRIGHT_CHROME_PATH ให้ชี้ไปที่ Chrome ในเครื่อง
 */
const chromePath = process.env.PLAYWRIGHT_CHROME_PATH;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "th-TH",
    timezoneId: "Asia/Bangkok",
    trace: "retain-on-failure",
    ...(chromePath ? { launchOptions: { executablePath: chromePath } } : {}),
  },
  projects: [
    {
      name: "mobile-360",
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 780 }, defaultBrowserType: "chromium" },
    },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
