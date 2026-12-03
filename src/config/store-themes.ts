/**
 * ธีมหน้าร้าน ต้องตรงกับ check ใน migration 20261203000009 (มี test ตรวจ)
 * ธีมที่ pro = true ใช้ได้เฉพาะแพ็กเกจ Pro (ตรวจทั้งใน UI, server action และ trigger ในฐานข้อมูล)
 */
export type StoreThemeId = "classic" | "minimal" | "pastel" | "bold" | "nature" | "midnight";
export type ColorScheme = "auto" | "light" | "dark";

interface Palette {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
}

export interface StoreTheme {
  id: StoreThemeId;
  name: string;
  description: string;
  pro: boolean;
  primary: string;
  light: Palette;
  dark: Palette;
  /** มุมโค้งของปุ่มและการ์ด */
  radius: string;
  /** solid = ปุ่มพื้นสีหลัก, outline = ปุ่มเส้นขอบ, soft = ปุ่มพื้นสีอ่อน */
  button: "solid" | "outline" | "soft";
  headingWeight: 600 | 700 | 800;
}

const DARK_BASE: Palette = { bg: "#0b1220", surface: "#131c2e", text: "#f1f5f9", muted: "#a3b1c6", border: "#26334a" };

export const STORE_THEMES: Record<StoreThemeId, StoreTheme> = {
  classic: {
    id: "classic",
    name: "คลาสสิก",
    description: "สีน้ำเงินสุภาพ อ่านง่าย",
    pro: false,
    primary: "#1e3a8a",
    light: { bg: "#f8fafc", surface: "#ffffff", text: "#0f172a", muted: "#475569", border: "#e2e8f0" },
    dark: DARK_BASE,
    radius: "14px",
    button: "solid",
    headingWeight: 700,
  },
  minimal: {
    id: "minimal",
    name: "มินิมอล",
    description: "ขาวดำเรียบ เน้นเนื้อหา",
    pro: false,
    primary: "#111827",
    light: { bg: "#ffffff", surface: "#ffffff", text: "#111827", muted: "#4b5563", border: "#d1d5db" },
    dark: { bg: "#0a0a0a", surface: "#171717", text: "#fafafa", muted: "#a3a3a3", border: "#2e2e2e" },
    radius: "6px",
    button: "outline",
    headingWeight: 600,
  },
  pastel: {
    id: "pastel",
    name: "พาสเทล",
    description: "โทนชมพูอ่อน ละมุน",
    pro: true,
    primary: "#be185d",
    light: { bg: "#fdf2f8", surface: "#ffffff", text: "#3b0a24", muted: "#7a4560", border: "#f5d0e3" },
    dark: { bg: "#1a0b14", surface: "#2a1220", text: "#fdf2f8", muted: "#d8a9c2", border: "#4a2238" },
    radius: "24px",
    button: "soft",
    headingWeight: 700,
  },
  bold: {
    id: "bold",
    name: "จัดจ้าน",
    description: "สีส้มสด ตัวหนา โดดเด่น",
    pro: true,
    primary: "#c2410c",
    light: { bg: "#fff7ed", surface: "#ffffff", text: "#1c0d02", muted: "#6b4a33", border: "#fed7aa" },
    dark: { bg: "#140a04", surface: "#24140a", text: "#fff7ed", muted: "#d6b79c", border: "#45291a" },
    radius: "4px",
    button: "solid",
    headingWeight: 800,
  },
  nature: {
    id: "nature",
    name: "ธรรมชาติ",
    description: "โทนเขียว สบายตา",
    pro: true,
    primary: "#15803d",
    light: { bg: "#f0fdf4", surface: "#ffffff", text: "#052e16", muted: "#3f5f4a", border: "#bbf7d0" },
    dark: { bg: "#06140b", surface: "#0e2416", text: "#ecfdf5", muted: "#9cc7ab", border: "#1d4029" },
    radius: "16px",
    button: "soft",
    headingWeight: 700,
  },
  midnight: {
    id: "midnight",
    name: "มิดไนต์",
    description: "พื้นเข้ม สีม่วงหรู",
    pro: true,
    primary: "#7c3aed",
    light: { bg: "#f5f3ff", surface: "#ffffff", text: "#1e1238", muted: "#5b4b7a", border: "#ddd6fe" },
    dark: { bg: "#0c0818", surface: "#171028", text: "#f5f3ff", muted: "#b4a6d6", border: "#2e2448" },
    radius: "12px",
    button: "solid",
    headingWeight: 700,
  },
};

export const STORE_THEME_IDS = Object.keys(STORE_THEMES) as StoreThemeId[];
export const DEFAULT_STORE_THEME: StoreThemeId = "classic";

export function isStoreThemeId(v: string): v is StoreThemeId {
  return v in STORE_THEMES;
}

/**
 * ธีมที่ใช้แสดงจริง: ถ้าแพ็กเกจ Pro หมดอายุ ธีม Pro จะกลับเป็นธีมพื้นฐาน (ข้อมูลเดิมยังเก็บไว้)
 */
export function effectiveStoreTheme(theme: string, isPro: boolean): StoreTheme {
  const t = isStoreThemeId(theme) ? STORE_THEMES[theme] : STORE_THEMES[DEFAULT_STORE_THEME];
  return t.pro && !isPro ? STORE_THEMES[DEFAULT_STORE_THEME] : t;
}
