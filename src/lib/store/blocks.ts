import { z } from "zod";

/** บล็อกที่ตัวแก้ไขเปิดให้เพิ่มได้ในเฟส 7 (product, tip มาในเฟส 8-9) */
export const EDITABLE_BLOCK_TYPES = ["link", "text", "youtube", "booking"] as const;
export type EditableBlockType = (typeof EDITABLE_BLOCK_TYPES)[number];
export type BlockType = EditableBlockType | "product" | "tip";

export const BLOCK_TYPE_LABEL: Record<BlockType, string> = {
  link: "ปุ่มลิงก์",
  text: "ข้อความ / หัวข้อ",
  youtube: "วิดีโอ YouTube",
  booking: "ปุ่มขอจองงาน / ขอใบเสนอราคา",
  product: "การ์ดสินค้า",
  tip: "ปุ่มเลี้ยงกาแฟ",
};

export const DEFAULT_BOOKING_LABEL = "ขอจองงาน / ขอใบเสนอราคา";

/** ลิงก์เว็บที่ปลอดภัย: http/https เท่านั้น (กัน javascript:, data:) */
export function isWebUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** ลิงก์ติดต่อ: เว็บ, mailto: หรือ tel: */
export function isContactUrl(v: string): boolean {
  if (isWebUrl(v)) return true;
  if (/^mailto:[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/i.test(v)) return true;
  return /^tel:\+?[0-9-]{6,20}$/.test(v);
}

/** แปลงข้อความที่ผู้ใช้พิมพ์ให้เป็นลิงก์: ใส่ https:// ให้ถ้าไม่มี, อีเมลเป็น mailto:, เบอร์เป็น tel: */
export function normalizeUrlInput(raw: string, { contact = false } = {}): string {
  const v = raw.trim();
  if (!v) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return v;
  if (contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  if (contact && /^\+?[0-9][0-9\s-]{5,19}$/.test(v)) return `tel:${v.replace(/\s/g, "")}`;
  return `https://${v}`;
}

/** ดึงรหัสวิดีโอ YouTube (11 ตัว) จากลิงก์ youtube.com / youtu.be / shorts / embed */
export function youtubeId(input: string): string | null {
  const v = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      id = m?.[1] ?? null;
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

const label = (max: number, name: string) =>
  z.string().trim().min(1, `กรอก${name}`).max(max, `${name}ยาวเกินไป (ไม่เกิน ${max} ตัวอักษร)`);
const optional = (max: number, name: string) =>
  z
    .string()
    .trim()
    .max(max, `${name}ยาวเกินไป (ไม่เกิน ${max} ตัวอักษร)`)
    // nullish: ค่าที่บันทึกในฐานข้อมูลเป็น null ได้
    .nullish()
    .transform((v) => (v ? v : null));

export const linkConfigSchema = z.object({
  label: label(80, "ข้อความบนปุ่ม"),
  url: z.string().trim().max(500, "ลิงก์ยาวเกินไป").refine(isWebUrl, "ลิงก์ต้องขึ้นต้นด้วย https://"),
});

export const textConfigSchema = z
  .object({ heading: optional(100, "หัวข้อ"), body: optional(1000, "ข้อความ") })
  .refine((v) => v.heading || v.body, { message: "กรอกหัวข้อหรือข้อความอย่างน้อยหนึ่งช่อง", path: ["body"] });

export const youtubeConfigSchema = z.object({
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, "ลิงก์ YouTube ไม่ถูกต้อง"),
  title: optional(100, "ชื่อวิดีโอ"),
});

export const bookingConfigSchema = z.object({
  label: label(80, "ข้อความบนปุ่ม"),
  description: optional(200, "คำอธิบาย"),
  url: z
    .string()
    .trim()
    .max(500, "ลิงก์ยาวเกินไป")
    .refine(isContactUrl, "ใส่ลิงก์ (เช่น LINE, Messenger) อีเมล หรือเบอร์โทร"),
});

export type LinkConfig = z.infer<typeof linkConfigSchema>;
export type TextConfig = z.infer<typeof textConfigSchema>;
export type YoutubeConfig = z.infer<typeof youtubeConfigSchema>;
export type BookingConfig = z.infer<typeof bookingConfigSchema>;

export type ParsedBlock =
  | { id: string; type: "link"; config: LinkConfig }
  | { id: string; type: "text"; config: TextConfig }
  | { id: string; type: "youtube"; config: YoutubeConfig }
  | { id: string; type: "booking"; config: BookingConfig };

const SCHEMAS = {
  link: linkConfigSchema,
  text: textConfigSchema,
  youtube: youtubeConfigSchema,
  booking: bookingConfigSchema,
} as const;

export function isEditableBlockType(v: string): v is EditableBlockType {
  return (EDITABLE_BLOCK_TYPES as readonly string[]).includes(v);
}

/** ตรวจ config จากฐานข้อมูลอีกชั้นก่อนแสดงบนหน้าร้าน (ข้อมูลเสียจะถูกข้าม) */
export function parseBlock(raw: { id: string; type: string; config: unknown }): ParsedBlock | null {
  if (!isEditableBlockType(raw.type)) return null;
  const r = SCHEMAS[raw.type].safeParse(raw.config);
  return r.success ? ({ id: raw.id, type: raw.type, config: r.data } as ParsedBlock) : null;
}

/** อ่านค่าจากฟอร์มแก้ไขบล็อกตามชนิด */
export function blockConfigFromForm(type: EditableBlockType, get: (key: string) => string) {
  switch (type) {
    case "link":
      return linkConfigSchema.safeParse({ label: get("label"), url: normalizeUrlInput(get("url")) });
    case "text":
      return textConfigSchema.safeParse({ heading: get("heading"), body: get("body") });
    case "youtube": {
      const id = youtubeId(get("url"));
      return youtubeConfigSchema.safeParse({ videoId: id ?? "", title: get("title") });
    }
    case "booking":
      return bookingConfigSchema.safeParse({
        label: get("label") || DEFAULT_BOOKING_LABEL,
        description: get("description"),
        url: normalizeUrlInput(get("url"), { contact: true }),
      });
  }
}
