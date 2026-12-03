import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { effectiveStoreTheme, STORE_THEME_IDS, STORE_THEMES } from "@/config/store-themes";
import { storeThemeCss } from "@/components/store/store-view";
import { blockConfigFromForm, isContactUrl, isWebUrl, normalizeUrlInput, parseBlock, youtubeId } from "./blocks";
import { contrastRatio, parseSocialLinks, readableTextOn, socialLinksFromForm } from "./profile";
import { MAX_STORE_BLOCKS, normalizeUsername, RESERVED_USERNAMES, suggestUsername, USERNAME_CHANGE_LIMIT, usernameError } from "./username";

const migration = readFileSync(path.join(process.cwd(), "supabase/migrations/20261203000009_store_phase7.sql"), "utf8");

describe("username", () => {
  it("รับชื่อที่ถูกรูปแบบ", () => {
    for (const u of ["abc", "baan-kanom", "shop123", "a1b"]) expect(usernameError(u)).toBeNull();
  });
  it("ปฏิเสธชื่อผิดรูปแบบ", () => {
    for (const u of ["ab", "-abc", "abc-", "a--b", "ABC", "ร้านขนม", "a b c", "a_bc", "x".repeat(31)]) expect(usernameError(u)).not.toBeNull();
  });
  it("ปฏิเสธคำสงวน", () => {
    expect(usernameError("admin")).toMatch(/สงวน/);
    expect(usernameError("kebngernngai")).toMatch(/สงวน/);
  });
  it("normalize ตัด @ และทำตัวเล็ก", () => {
    expect(normalizeUsername("  @BaanKanom ")).toBe("baankanom");
  });
  it("เสนอชื่อจากชื่อธุรกิจภาษาอังกฤษ และคืนค่าว่างถ้าเป็นภาษาไทยล้วน", () => {
    expect(suggestUsername("Baan Kanom Shop!")).toBe("baan-kanom-shop");
    expect(suggestUsername("ร้านขนมแม่เอ")).toBe("");
    expect(suggestUsername("Admin")).toBe("");
  });
  it("คำสงวนและกฎใน migration ตรงกับฝั่ง TypeScript", () => {
    const list = migration.match(/any \(array\[([\s\S]*?)\]\)/)?.[1] ?? "";
    const sqlWords = [...list.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]).sort();
    expect(sqlWords).toEqual([...RESERVED_USERNAMES].sort());
    expect(migration).toContain(`when 'username_changes' then ${USERNAME_CHANGE_LIMIT}`);
    expect(migration).toContain(`when 'max_blocks' then ${MAX_STORE_BLOCKS}`);
  });
});

describe("ธีม", () => {
  it("ธีมใน migration ตรงกับ config และธีม Pro ตรงกัน", () => {
    const check = migration.match(/theme in \(([^)]*)\)/)?.[1] ?? "";
    expect([...check.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort()).toEqual([...STORE_THEME_IDS].sort());
    const pro = migration.match(/p_theme in \(([^)]*)\)/)?.[1] ?? "";
    expect([...pro.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort()).toEqual(STORE_THEME_IDS.filter((t) => STORE_THEMES[t].pro).sort());
  });
  it("มีธีม 5-6 แบบ และธีมฟรีอย่างน้อย 2 แบบ", () => {
    expect(STORE_THEME_IDS.length).toBeGreaterThanOrEqual(5);
    expect(STORE_THEME_IDS.filter((t) => !STORE_THEMES[t].pro).length).toBeGreaterThanOrEqual(2);
  });
  it("ธีม Pro กลับเป็นคลาสสิกเมื่อไม่ใช่ Pro", () => {
    expect(effectiveStoreTheme("midnight", false).id).toBe("classic");
    expect(effectiveStoreTheme("midnight", true).id).toBe("midnight");
    expect(effectiveStoreTheme("minimal", false).id).toBe("minimal");
    expect(effectiveStoreTheme("hacked", true).id).toBe("classic");
  });
  it("ตัวอักษรหลักของทุกธีมอ่านง่าย (contrast ≥ 4.5) ทั้งโหมดสว่างและมืด", () => {
    for (const t of Object.values(STORE_THEMES)) {
      for (const p of [t.light, t.dark]) {
        expect(contrastRatio(p.text, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.muted, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(readableTextOn(t.primary), t.primary)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("เลือกสีตัวอักษรบนปุ่มให้อ่านออก", () => {
    expect(readableTextOn("#ffff00")).toBe("#111111");
    expect(readableTextOn("#1e3a8a")).toBe("#ffffff");
  });
  it("CSS ของธีมใช้สีที่ผ่านการตรวจเท่านั้น", () => {
    const css = storeThemeCss({ theme: "classic", isPro: false, primaryColor: "red;}</style><script>", colorScheme: "auto" });
    expect(css).not.toContain("<");
    expect(css).toContain("--s-primary:#1e3a8a");
    expect(css).toContain("prefers-color-scheme:dark");
    expect(storeThemeCss({ theme: "classic", isPro: false, primaryColor: "#ff0000", colorScheme: "dark" })).toContain("--s-primary:#ff0000");
  });
});

describe("บล็อก", () => {
  it("ดึงรหัส YouTube จากลิงก์หลายแบบ", () => {
    const id = "dQw4w9WgXcQ";
    for (const u of [
      `https://www.youtube.com/watch?v=${id}&t=10`,
      `https://youtu.be/${id}?si=abc`,
      `youtube.com/shorts/${id}`,
      `https://m.youtube.com/embed/${id}`,
      id,
    ])
      expect(youtubeId(u)).toBe(id);
    expect(youtubeId("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("https://youtube.com/watch?v=short")).toBeNull();
  });
  it("รับเฉพาะลิงก์ http/https และช่องทางติดต่อที่ปลอดภัย", () => {
    expect(isWebUrl("https://line.me/ti/p/abc")).toBe(true);
    expect(isWebUrl("javascript:alert(1)")).toBe(false);
    expect(isWebUrl("data:text/html,hi")).toBe(false);
    expect(isContactUrl("mailto:a@b.co")).toBe(true);
    expect(isContactUrl("tel:0812345678")).toBe(true);
    expect(isContactUrl("javascript:alert(1)")).toBe(false);
  });
  it("เติม https:// และแปลงอีเมล/เบอร์เป็นลิงก์ติดต่อ", () => {
    expect(normalizeUrlInput("example.com")).toBe("https://example.com");
    expect(normalizeUrlInput("a@b.co", { contact: true })).toBe("mailto:a@b.co");
    expect(normalizeUrlInput("081 234 5678", { contact: true })).toBe("tel:0812345678");
    expect(normalizeUrlInput("javascript:alert(1)")).toBe("javascript:alert(1)");
  });
  it("ตรวจฟอร์มบล็อกแต่ละชนิด", () => {
    const get = (v: Record<string, string>) => (k: string) => v[k] ?? "";
    expect(blockConfigFromForm("link", get({ label: "ผลงาน", url: "example.com" }))).toMatchObject({ success: true, data: { url: "https://example.com" } });
    expect(blockConfigFromForm("link", get({ label: "x", url: "javascript:alert(1)" })).success).toBe(false);
    expect(blockConfigFromForm("text", get({})).success).toBe(false);
    expect(blockConfigFromForm("text", get({ heading: "สวัสดี" }))).toMatchObject({ success: true, data: { heading: "สวัสดี", body: null } });
    expect(blockConfigFromForm("youtube", get({ url: "https://youtu.be/dQw4w9WgXcQ" }))).toMatchObject({ success: true, data: { videoId: "dQw4w9WgXcQ" } });
    expect(blockConfigFromForm("youtube", get({ url: "https://vimeo.com/1" })).success).toBe(false);
    expect(blockConfigFromForm("booking", get({ url: "0812345678" }))).toMatchObject({ success: true, data: { url: "tel:0812345678", label: "ขอจองงาน / ขอใบเสนอราคา" } });
  });
  it("ข้ามบล็อกที่ข้อมูลเสียหรือยังไม่รองรับ", () => {
    expect(parseBlock({ id: "1", type: "link", config: { label: "x", url: "javascript:alert(1)" } })).toBeNull();
    expect(parseBlock({ id: "1", type: "product", config: {} })).toBeNull();
    expect(parseBlock({ id: "1", type: "text", config: { heading: "hi" } })).not.toBeNull();
    // ค่าที่บันทึกจากฟอร์มกลับมาอ่านได้ (ช่องว่างเก็บเป็น null)
    for (const [type, form] of [
      ["text", { heading: "hi" }],
      ["booking", { url: "0812345678" }],
      ["youtube", { url: "https://youtu.be/dQw4w9WgXcQ" }],
    ] as const) {
      const saved = blockConfigFromForm(type, (k) => (form as Record<string, string>)[k] ?? "");
      expect(saved.success).toBe(true);
      expect(parseBlock({ id: "1", type, config: JSON.parse(JSON.stringify(saved.data)) })).not.toBeNull();
    }
  });
});

describe("ลิงก์โซเชียล", () => {
  it("อ่านจากฟอร์มและรายงานช่องที่ผิด", () => {
    const r = socialLinksFromForm((k) => ({ social_facebook: "facebook.com/shop", social_line: "javascript:x" })[k] ?? "");
    expect(r.links).toEqual([{ platform: "facebook", url: "https://facebook.com/shop" }]);
    expect(r.errors).toHaveProperty("social_line");
  });
  it("ข้ามค่าที่ไม่ถูกต้องจากฐานข้อมูล", () => {
    expect(parseSocialLinks([{ platform: "facebook", url: "https://fb.com/x" }, { platform: "evil", url: "https://x" }, "bad"])).toHaveLength(1);
    expect(parseSocialLinks(null)).toEqual([]);
  });
});
