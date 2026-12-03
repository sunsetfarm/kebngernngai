/**
 * เฟส 7: ร้านในไบโอ (stores, store_blocks) RLS, กฎ username/ธีม และการอ่านหน้าร้านแบบสาธารณะ
 * ทุก test อยู่ใน transaction แล้ว rollback ข้อมูลไม่ค้าง
 */
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const USER_A = "aaaaaaaa-0000-4000-8000-000000000001";
const USER_B = "bbbbbbbb-0000-4000-8000-000000000002";
const BIZ_A = "a0000000-0000-4000-8000-00000000000a";
const BIZ_B = "b0000000-0000-4000-8000-00000000000b";

let db: Client;
beforeAll(async () => {
  db = new Client({ connectionString: DB_URL });
  await db.connect();
});
afterAll(async () => {
  await db?.end();
});

type Q = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** คาดว่าคำสั่งจะ error ด้วยรหัสนี้ (ใช้ savepoint เพื่อให้ transaction ใช้ต่อได้) */
async function fails(run: () => Promise<unknown>, code: string) {
  await db.query("savepoint expect_fail");
  await expect(run()).rejects.toMatchObject({ code });
  await db.query("rollback to savepoint expect_fail");
}

/** รันใน transaction เดียว: setup ด้วยสิทธิ์ postgres แล้วสลับ role ได้ */
async function tx(fn: (h: { q: Q; as: (who: "A" | "B" | "anon" | "admin") => Promise<void> }) => Promise<void>) {
  await db.query("begin");
  const q: Q = (sql, params) => db.query(sql, params as unknown[]);
  const as = async (who: "A" | "B" | "anon" | "admin") => {
    await db.query("reset role");
    if (who === "admin") {
      await db.query("select set_config('request.jwt.claims', '', true)");
      return;
    }
    if (who === "anon") {
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
      await db.query("set local role anon");
      return;
    }
    const sub = who === "A" ? USER_A : USER_B;
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub, role: "authenticated" })]);
    await db.query("set local role authenticated");
  };
  try {
    await fn({ q, as });
  } finally {
    await db.query("rollback");
  }
}

const createStoreA = (q: Q, username = "shop-a") =>
  q("insert into public.stores (business_id, username, display_name) values ($1, $2, 'ร้านเอ') returning id", [BIZ_A, username]).then(
    (r) => r.rows[0].id as string,
  );

describe("stores RLS", () => {
  it("เจ้าของสร้างและเห็นร้านตัวเอง คนอื่นไม่เห็น", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      await createStoreA(q);
      expect((await q("select username from public.stores")).rows).toEqual([{ username: "shop-a" }]);
      await as("B");
      // B เห็นเฉพาะร้านตัวอย่างของตัวเองจาก seed
      expect((await q("select username from public.stores")).rows).toEqual([{ username: "freelance-b" }]);
      expect((await q("update public.stores set display_name = 'ยึด' where business_id = $1 returning id", [BIZ_A])).rows).toHaveLength(0);
      expect((await q("delete from public.stores where business_id = $1 returning id", [BIZ_A])).rows).toHaveLength(0);
    });
  });

  it("สร้างร้านให้ธุรกิจอื่นไม่ได้ และมีได้ 1 ร้านต่อธุรกิจ", async () => {
    await tx(async ({ q, as }) => {
      await as("B");
      await fails(() => createStoreA(q), "42501");
      await as("A");
      await createStoreA(q);
      await fails(() => createStoreA(q, "shop-a2"), "23505");
    });
  });

  it("ปฏิเสธ username ผิดรูปแบบ คำสงวน และชื่อซ้ำ", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      for (const bad of ["admin", "AB", "-x-", "a--b", "ร้าน"]) {
        await fails(() => createStoreA(q, bad), "23514");
      }
      await createStoreA(q, "taken");
      await as("B");
      await fails(() => q("update public.stores set username = 'taken' where business_id = $1", [BIZ_B]), "23505");
    });
  });

  it("เปลี่ยน username ได้ 3 ครั้ง และแก้ตัวนับ/สถานะระงับเองไม่ได้", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      const id = await createStoreA(q);
      for (const u of ["shop-a1", "shop-a2", "shop-a3"]) await q("update public.stores set username = $1 where id = $2", [u, id]);
      await q("update public.stores set username_changes = 0, suspended_at = null, business_id = $1 where id = $2", [BIZ_B, id]);
      const row = (await q("select username_changes, business_id from public.stores where id = $1", [id])).rows[0];
      expect(row).toEqual({ username_changes: 3, business_id: BIZ_A });
      await fails(() => q("update public.stores set username = 'shop-a4' where id = $1", [id]), "KGS01");
    });
  });

  it("ฟรี: ใช้ธีม Pro และซ่อนป้ายไม่ได้ / Pro: ได้", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      const id = await createStoreA(q);
      await fails(() => q("update public.stores set theme = 'midnight' where id = $1", [id]), "KGS02");
      await fails(() => q("update public.stores set brand_badge_hidden = true where id = $1", [id]), "KGS02");
      await q("update public.stores set theme = 'minimal' where id = $1", [id]);
      await as("admin");
      await q("update public.subscriptions set plan = 'pro', plan_expires_at = now() + interval '1 day' where business_id = $1", [BIZ_A]);
      await as("A");
      await q("update public.stores set theme = 'midnight', brand_badge_hidden = true where id = $1", [id]);
      // หมดอายุแล้ว: ค่าเดิมยังอยู่ และแก้ช่องอื่นได้ตามปกติ
      await as("admin");
      await q("update public.subscriptions set plan_expires_at = now() - interval '1 second' where business_id = $1", [BIZ_A]);
      await as("A");
      await q("update public.stores set bio = 'ยังแก้ได้' where id = $1", [id]);
      expect((await q("select theme, brand_badge_hidden from public.stores where id = $1", [id])).rows[0]).toEqual({
        theme: "midnight",
        brand_badge_hidden: true,
      });
    });
  });
});

describe("store_blocks RLS", () => {
  it("ใส่บล็อกในร้านของคนอื่นไม่ได้ และคนอื่นไม่เห็นบล็อก", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      const storeA = await createStoreA(q);
      await q("insert into public.store_blocks (store_id, business_id, type, config) values ($1, $2, 'text', '{\"heading\":\"hi\"}')", [storeA, BIZ_A]);
      await as("B");
      expect((await q("select * from public.store_blocks where store_id = $1", [storeA])).rows).toHaveLength(0);
      // อ้าง business ของตัวเองแต่ใส่ร้านของ A
      await fails(() => q("insert into public.store_blocks (store_id, business_id, type) values ($1, $2, 'text')", [storeA, BIZ_B]), "KGS03");
      await fails(() => q("insert into public.store_blocks (store_id, business_id, type) values ($1, $2, 'text')", [storeA, BIZ_A]), "42501");
    });
  });

  it("จำกัด 50 บล็อกต่อร้าน และเปลี่ยนชนิดบล็อกไม่ได้", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      const storeA = await createStoreA(q);
      await q(
        "insert into public.store_blocks (store_id, business_id, type, position) select $1, $2, 'text', g from generate_series(1, 50) g",
        [storeA, BIZ_A],
      );
      await fails(() => q("insert into public.store_blocks (store_id, business_id, type) values ($1, $2, 'link')", [storeA, BIZ_A]), "KGS04");
      await fails(() => q("update public.store_blocks set type = 'link' where position = 1"), "KGS03");
    });
  });
});

describe("หน้าร้านสาธารณะ", () => {
  it("anon อ่านตารางตรงไม่ได้ อ่านผ่าน get_public_store เฉพาะร้านที่เผยแพร่", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      const storeA = await createStoreA(q);
      await q(
        `insert into public.store_blocks (store_id, business_id, type, position, config, is_visible) values
          ($1, $2, 'text', 1, '{"heading":"เห็น"}', true),
          ($1, $2, 'text', 0, '{"heading":"ซ่อน"}', false),
          ($1, $2, 'product', 2, '{}', true)`,
        [storeA, BIZ_A],
      );
      await as("anon");
      await fails(() => q("select * from public.stores"), "42501");
      await fails(() => q("select * from public.store_blocks"), "42501");
      expect((await q("select public.get_public_store('shop-a') as s")).rows[0].s).toBeNull();

      await as("A");
      await q("update public.stores set is_published = true where id = $1", [storeA]);
      await as("anon");
      const s = (await q("select public.get_public_store('SHOP-A') as s")).rows[0].s as Record<string, unknown>;
      expect(s).toMatchObject({ username: "shop-a", display_name: "ร้านเอ", is_pro: false });
      expect(s).not.toHaveProperty("business_id");
      expect(s).not.toHaveProperty("id");
      expect((s.blocks as { config: unknown }[]).map((b) => b.config)).toEqual([{ heading: "เห็น" }]);
      expect((await q("select * from public.list_public_store_usernames()")).rows.map((r) => r.username)).toContain("shop-a");

      // ระงับร้าน (service role เท่านั้น) แล้วหน้าร้านหายไป
      await as("admin");
      await q("update public.stores set suspended_at = now() where id = $1", [storeA]);
      await as("anon");
      expect((await q("select public.get_public_store('shop-a') as s")).rows[0].s).toBeNull();
    });
  });

  it("anon อัปโหลดรูปร้านไม่ได้ และเจ้าของอัปโหลดได้เฉพาะโฟลเดอร์ตัวเอง", async () => {
    await tx(async ({ q, as }) => {
      await as("A");
      await q("insert into storage.objects (bucket_id, name, owner) values ('store-media', $1, $2)", [`${BIZ_A}/avatar.png`, USER_A]);
      await fails(() => q("insert into storage.objects (bucket_id, name, owner) values ('store-media', $1, $2)", [`${BIZ_B}/avatar.png`, USER_A]), "42501");
      await as("anon");
      await fails(() => q("insert into storage.objects (bucket_id, name) values ('store-media', $1)", [`${BIZ_A}/x.png`]), "42501");
    });
  });
});
