/**
 * ทดสอบ Row Level Security: ผู้ใช้ A ต้องไม่เห็น/แก้ข้อมูลของผู้ใช้ B ไม่ว่ากรณีใด
 *
 * ต้องมี Supabase ในเครื่องที่ reset ด้วย seed แล้ว:
 *   npx supabase start && npx supabase db reset
 *   npm run test:rls
 *
 * ทุกเคสรันใน transaction แล้ว rollback จึงไม่ทำให้ข้อมูล seed เปลี่ยน
 */
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const USER_A = "aaaaaaaa-0000-4000-8000-000000000001";
const USER_B = "bbbbbbbb-0000-4000-8000-000000000002";
const BIZ_A = "a0000000-0000-4000-8000-00000000000a";
const BIZ_B = "b0000000-0000-4000-8000-00000000000b";
const CUSTOMER_B = "c0000000-0000-4000-8000-0000000000b1";
const DOC_B = "d0000000-0000-4000-8000-0000000000b1";

let db: Client;

beforeAll(async () => {
  db = new Client({ connectionString: DB_URL });
  await db.connect();
});

afterAll(async () => {
  await db?.end();
});

type Role = { kind: "user"; id: string } | { kind: "anon" };

/** รันโค้ดในนามผู้ใช้ (หรือ anon) ภายใน transaction แล้ว rollback ทุกครั้ง */
async function as<T>(role: Role, fn: (q: Client["query"]) => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    if (role.kind === "user") {
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: role.id, role: "authenticated" }),
      ]);
      await db.query("set local role authenticated");
    } else {
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
      await db.query("set local role anon");
    }
    return await fn(db.query.bind(db) as Client["query"]);
  } finally {
    await db.query("rollback");
  }
}

const A: Role = { kind: "user", id: USER_A };
const B: Role = { kind: "user", id: USER_B };
const ANON: Role = { kind: "anon" };

async function expectError(p: Promise<unknown>) {
  await expect(p).rejects.toThrow();
}

describe("การอ่านข้อมูล", () => {
  const tables = ["businesses", "customers", "documents", "document_items", "item_templates", "subscriptions"];

  it.each(tables)("A เห็นเฉพาะ %s ของธุรกิจตัวเอง", async (table) => {
    const col = table === "businesses" ? "id" : "business_id";
    const rows = await as(A, (q) => q(`select ${col} as biz from public.${table}`));
    expect(rows.rows.length).toBeGreaterThan(0);
    expect(rows.rows.every((r: { biz: string }) => r.biz === BIZ_A)).toBe(true);
  });

  it("B เห็นเฉพาะของตัวเองเช่นกัน", async () => {
    const rows = await as(B, (q) => q("select business_id from public.customers"));
    expect(rows.rows.map((r: { business_id: string }) => r.business_id)).toEqual([BIZ_B]);
  });

  it("A เห็น profile ของตัวเองเท่านั้น", async () => {
    const rows = await as(A, (q) => q("select id from public.profiles"));
    expect(rows.rows).toEqual([{ id: USER_A }]);
  });

  it("A อ่านเอกสารของ B ด้วย id ตรงๆ ไม่ได้", async () => {
    const rows = await as(A, (q) => q("select * from public.documents where id = $1", [DOC_B]));
    expect(rows.rowCount).toBe(0);
  });

  it("A อ่าน stripe_events ไม่ได้", async () => {
    await expectError(as(A, (q) => q("select * from public.stripe_events")));
  });

  it.each(["businesses", "customers", "documents", "payments", "profiles", "audit_log"])(
    "anon เข้า %s ไม่ได้",
    async (table) => {
      await expectError(as(ANON, (q) => q(`select * from public.${table}`)));
    },
  );
});

describe("การเขียนข้อมูล", () => {
  it("A เพิ่ม/แก้ลูกค้า เอกสาร และรายการของธุรกิจตัวเองได้ (กรณีปกติต้องผ่าน)", async () => {
    await as(A, async (q) => {
      const c = await q("insert into public.customers (business_id, name) values ($1, 'ลูกค้าใหม่') returning id", [BIZ_A]);
      const customerId = c.rows[0].id;
      const d = await q(
        "insert into public.documents (business_id, customer_id, type, number) values ($1, $2, 'invoice', 'INV-TEST') returning id",
        [BIZ_A, customerId],
      );
      await q(
        "insert into public.document_items (document_id, business_id, name, unit_price_satang, amount_satang) values ($1, $2, 'x', 100, 100)",
        [d.rows[0].id, BIZ_A],
      );
      const p = await q(
        "insert into public.payments (document_id, business_id, amount_satang, method) values ($1, $2, 100, 'cash')",
        [d.rows[0].id, BIZ_A],
      );
      expect(p.rowCount).toBe(1);
    });
  });

  it("เลขที่เอกสารซ้ำในธุรกิจเดียวกันไม่ได้", async () => {
    await expectError(
      as(A, (q) => q("insert into public.documents (business_id, type, number) values ($1, 'invoice', 'INV-2569-0001')", [BIZ_A])),
    );
  });

  it("A เพิ่มลูกค้าเข้าธุรกิจของ B ไม่ได้", async () => {
    await expectError(
      as(A, (q) => q("insert into public.customers (business_id, name) values ($1, 'แอบใส่')", [BIZ_B])),
    );
  });

  it("A แก้/ลบลูกค้าของ B ไม่ได้ (ไม่มีแถวถูกแก้)", async () => {
    const upd = await as(A, (q) => q("update public.customers set name = 'ถูกแก้' where id = $1", [CUSTOMER_B]));
    expect(upd.rowCount).toBe(0);
    const del = await as(A, (q) => q("delete from public.customers where id = $1", [CUSTOMER_B]));
    expect(del.rowCount).toBe(0);
  });

  it("A สร้างเอกสารของตัวเองที่อ้างลูกค้าของ B ไม่ได้", async () => {
    await expectError(
      as(A, (q) =>
        q(
          "insert into public.documents (business_id, customer_id, type, number) values ($1, $2, 'invoice', 'INV-X')",
          [BIZ_A, CUSTOMER_B],
        ),
      ),
    );
  });

  it("A เพิ่มรายการเข้าเอกสารของ B ไม่ได้", async () => {
    await expectError(
      as(A, (q) =>
        q(
          "insert into public.document_items (document_id, business_id, name, unit_price_satang, amount_satang) values ($1, $2, 'x', 1, 1)",
          [DOC_B, BIZ_A],
        ),
      ),
    );
  });

  it("A บันทึกรับเงินในเอกสารของ B ไม่ได้", async () => {
    await expectError(
      as(A, (q) =>
        q(
          "insert into public.payments (document_id, business_id, amount_satang, method) values ($1, $2, 100, 'cash')",
          [DOC_B, BIZ_B],
        ),
      ),
    );
  });

  it("A ย้ายธุรกิจตัวเองไปเป็นของ B ไม่ได้", async () => {
    await expectError(as(A, (q) => q("update public.businesses set owner_id = $1 where id = $2", [USER_B, BIZ_A])));
  });

  it("A สร้างธุรกิจในนามผู้อื่นไม่ได้", async () => {
    await expectError(
      as(A, (q) => q("insert into public.businesses (owner_id, name, kind) values ($1, 'ปลอม', 'seller')", [USER_B])),
    );
  });

  it("A อัปเกรดแพ็กเกจตัวเองเป็น Pro เองไม่ได้ (ต้องผ่าน webhook เท่านั้น)", async () => {
    await expectError(as(A, (q) => q("update public.subscriptions set plan = 'pro'")));
  });

  it("A แก้ตัวนับเลขที่เอกสารเองไม่ได้", async () => {
    await expectError(
      as(A, (q) =>
        q("insert into public.document_counters (business_id, type, year, last_value) values ($1, 'invoice', 2026, 99)", [
          BIZ_A,
        ]),
      ),
    );
  });

  it("audit_log: บันทึกได้ในนามตัวเอง แต่แก้/ลบ/ปลอมตัวไม่ได้", async () => {
    const ok = await as(A, (q) =>
      q(
        "insert into public.audit_log (business_id, actor_id, entity_type, action) values ($1, $2, 'business', 'test')",
        [BIZ_A, USER_A],
      ),
    );
    expect(ok.rowCount).toBe(1);
    await expectError(
      as(A, (q) =>
        q("insert into public.audit_log (business_id, actor_id, entity_type, action) values ($1, $2, 'business', 'x')", [
          BIZ_B,
          USER_A,
        ]),
      ),
    );
    await expectError(
      as(A, (q) =>
        q(
          "insert into public.audit_log (business_id, actor_id, actor_type, entity_type, action) values ($1, $2, 'customer', 'business', 'x')",
          [BIZ_A, USER_A],
        ),
      ),
    );
    await expectError(as(A, (q) => q("delete from public.audit_log")));
  });

  it("anon เขียนอะไรไม่ได้เลย", async () => {
    await expectError(as(ANON, (q) => q("insert into public.customers (business_id, name) values ($1, 'x')", [BIZ_A])));
  });
});

describe("Storage", () => {
  it("A อ่านไฟล์โลโก้/สลิปของ B ไม่ได้", async () => {
    await db.query("begin");
    try {
      await db.query(
        "insert into storage.objects (bucket_id, name, owner_id) values ('logos', $1, $2), ('slips', $3, $2)",
        [`${BIZ_B}/logo.png`, USER_B, `${BIZ_B}/slip.png`],
      );
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: USER_A, role: "authenticated" }),
      ]);
      await db.query("set local role authenticated");
      const rows = await db.query("select name from storage.objects where bucket_id in ('logos','slips')");
      expect(rows.rowCount).toBe(0);
      await db.query("reset role");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: USER_B, role: "authenticated" }),
      ]);
      await db.query("set local role authenticated");
      const own = await db.query("select name from storage.objects where bucket_id in ('logos','slips')");
      expect(own.rowCount).toBe(2);
    } finally {
      await db.query("rollback");
    }
  });
});
