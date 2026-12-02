/**
 * ตัวแปรสาธารณะ (ส่งถึง browser ได้) อ่านผ่านไฟล์นี้ที่เดียว
 * ความลับฝั่ง server ห้ามขึ้นต้นด้วย NEXT_PUBLIC_
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`ไม่ได้ตั้งค่า environment variable: ${name} (ดู .env.example)`);
  }
  return value;
}

export const publicEnv = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: () =>
    required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  siteUrl: () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};
