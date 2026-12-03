/**
 * กฎของ username ร้าน (/@username) ต้องตรงกับ migration 20261203000009 (มี test ตรวจ)
 */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
/** เปลี่ยน username ได้กี่ครั้งหลังสร้างร้าน (ตรงกับ store_rule('username_changes')) */
export const USERNAME_CHANGE_LIMIT = 3;
/** จำนวนบล็อกสูงสุดต่อร้าน (ตรงกับ store_rule('max_blocks')) */
export const MAX_STORE_BLOCKS = 50;

export const RESERVED_USERNAMES: readonly string[] = [
  "admin", "administrator", "root", "system", "support", "help", "helpdesk", "contact", "about",
  "api", "app", "www", "mail", "email", "ftp", "cdn", "static", "assets", "img", "images", "media",
  "login", "logout", "signin", "signup", "register", "auth", "oauth", "account", "accounts",
  "settings", "dashboard", "billing", "pricing", "plans", "pro", "upgrade", "checkout", "pay", "payment",
  "payments", "invoice", "invoices", "receipt", "receipts", "quotation", "quotations", "documents",
  "customers", "reports", "store", "stores", "shop", "shops", "order", "orders", "product", "products",
  "privacy", "terms", "refund", "legal", "security", "status", "blog", "news", "docs", "official",
  "kebngernngai", "kebngern", "promptpay", "stripe", "supabase", "vercel", "test", "null", "undefined",
  "onboarding", "sitemap", "robots", "favicon", "report", "abuse", "staff", "team", "moderator", "owner",
];

const PATTERN = /^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$/;

/** ตัดช่องว่าง, ตัด @ นำหน้า และทำเป็นตัวเล็ก */
export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

/** คืนข้อความผิดพลาดภาษาไทย หรือ null ถ้าใช้ได้ */
export function usernameError(username: string): string | null {
  if (username.length < USERNAME_MIN) return `ชื่อร้านในลิงก์ต้องยาวอย่างน้อย ${USERNAME_MIN} ตัว`;
  if (username.length > USERNAME_MAX) return `ชื่อร้านในลิงก์ยาวได้ไม่เกิน ${USERNAME_MAX} ตัว`;
  if (!PATTERN.test(username) || username.includes("--"))
    return "ใช้ได้เฉพาะ a-z, 0-9 และขีดกลาง (ห้ามขึ้นต้นหรือลงท้ายด้วยขีด และห้ามมีขีดติดกัน)";
  if (RESERVED_USERNAMES.includes(username)) return "ชื่อนี้สงวนไว้ เลือกชื่ออื่น";
  return null;
}

/** เสนอ username จากชื่อธุรกิจ (ถ้าชื่อเป็นภาษาไทยล้วนจะได้ค่าว่าง) */
export function suggestUsername(name: string): string {
  const s = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, USERNAME_MAX)
    .replace(/-+$/, "");
  return usernameError(s) ? "" : s;
}
