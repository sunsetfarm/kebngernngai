/**
 * ทดสอบเลขที่เอกสารอัตโนมัติและฟังก์ชันบันทึกเอกสาร (เฟส 2)
 * ต้องมี Supabase ในเครื่องที่ reset ด้วย seed แล้ว (ดู rls.test.ts)
 */
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const USER_A = "aaaaaaaa-0000-4000-8000-000000000001";
const USER_B = "bbbbbbbb-0000-4000-8000-000000000002";
const CUSTOMER_A = "c0000000-0000-4000-8000-0000000000a1";
const CUSTOMER_B = "c0000000-0000-4000-8000-0000000000b1";
const DOC_A = "d0000000-0000-4000-8000-0000000000a1";
const DOC_B = "d0000000-0000-4000-8000-0000000000b1";

let db: Client;
beforeAll(async () => {
  db = new Client({ connectionString: DB_URL });
  await db.connect();
});
afterAll(async () => {
  await db?.end();
});

async function asUser<T>(userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    if (userId) {
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated" })]);
      await db.query("set local role authenticated");
    } else {
      await db.query("set local role anon");
    }
    return await fn();
  } finally {
    await db.query("rollback");
  }
}

const doc = (overrides: Record<string, unknown> = {}) => ({
  type: "invoice",
  customer_id: CUSTOMER_A,
  issue_date: "2026-12-02",
  due_date: "2026-12-09",
  subtotal_satang: 10000,
  discount_satang: 0,
  shipping_satang: 0,
  vat_mode: "none",
  vat_satang: 0,
  withholding_rate_bp: 0,
  withholding_satang: 0,
  total_satang: 10000,
  notes: "",
  ...overrides,
});
const items = [{ name: "สินค้า", quantity: "2", unit: "ชิ้น", unit_price_satang: 5000, amount_satang: 10000 }];

async function save(id: string | null, d: object, i: object[] = items) {
  const r = await db.query("select public.save_document($1, $2, $3) as id", [id, JSON.stringify(d), JSON.stringify(i)]);
  return r.rows[0].id as string;
}

describe("เลขที่เอกสาร", () => {
  it("รันต่อจากเลขเดิม แยกตามประเภท และปี พ.ศ. ตามวันที่ออก", async () => {
    await asUser(USER_A, async () => {
      const id1 = await save(null, doc());
      const id2 = await save(null, doc());
      const q = await save(null, doc({ type: "quotation", due_date: null }));
      const next = await save(null, doc({ issue_date: "2027-01-05", due_date: null }));
      const r = await db.query("select id, number from public.documents where id = any($1)", [[id1, id2, q, next]]);
      const byId = Object.fromEntries(r.rows.map((x: { id: string; number: string }) => [x.id, x.number]));
      expect(byId[id1]).toBe("INV-2569-0002"); // seed มี INV-2569-0001 แล้ว
      expect(byId[id2]).toBe("INV-2569-0003");
      expect(byId[q]).toBe("QT-2569-0001");
      expect(byId[next]).toBe("INV-2570-0001");
    });
  });

  it("ตัวนับของ B แยกจาก A", async () => {
    await asUser(USER_B, async () => {
      const id = await save(null, doc({ customer_id: CUSTOMER_B, type: "quotation", due_date: null }));
      const r = await db.query("select number, business_id from public.documents where id = $1", [id]);
      expect(r.rows[0].number).toBe("QT-2569-0002");
    });
  });

  it("anon เรียกฟังก์ชันไม่ได้", async () => {
    await expect(asUser(null, () => db.query("select public.next_document_number('invoice', null)"))).rejects.toThrow();
    await expect(asUser(null, () => save(null, doc()))).rejects.toThrow();
  });
});

describe("save_document", () => {
  it("สร้างเอกสารพร้อมรายการ และบันทึก audit log", async () => {
    await asUser(USER_A, async () => {
      const id = await save(null, doc());
      const d = await db.query("select status, amount_due_satang from public.documents where id = $1", [id]);
      expect(d.rows[0]).toEqual({ status: "draft", amount_due_satang: "10000" });
      const it = await db.query("select count(*)::int as n from public.document_items where document_id = $1", [id]);
      expect(it.rows[0].n).toBe(1);
      const log = await db.query("select action from public.audit_log where entity_id = $1", [id]);
      expect(log.rows.map((x: { action: string }) => x.action)).toEqual(["created"]);
    });
  });

  it("แก้ไขแทนที่รายการเดิมทั้งหมด และเลขที่ไม่เปลี่ยน", async () => {
    await asUser(USER_A, async () => {
      await save(DOC_A, doc({ subtotal_satang: 30000, total_satang: 30000 }), [
        { name: "ก", quantity: "1", unit: "", unit_price_satang: 10000, amount_satang: 10000 },
        { name: "ข", quantity: "1", unit: "", unit_price_satang: 20000, amount_satang: 20000 },
      ]);
      const d = await db.query("select number, total_satang from public.documents where id = $1", [DOC_A]);
      expect(d.rows[0]).toEqual({ number: "INV-2569-0001", total_satang: "30000" });
      const it = await db.query("select name from public.document_items where document_id = $1 order by position", [DOC_A]);
      expect(it.rows.map((x: { name: string }) => x.name)).toEqual(["ก", "ข"]);
    });
  });

  it("แก้เอกสารที่จ่ายแล้วไม่ได้", async () => {
    await asUser(USER_A, async () => {
      await db.query("update public.documents set status = 'paid' where id = $1", [DOC_A]);
      await expect(save(DOC_A, doc())).rejects.toThrow(/locked/);
    });
  });

  it("A แก้เอกสารของ B ผ่านฟังก์ชันไม่ได้", async () => {
    await asUser(USER_A, async () => {
      await expect(save(DOC_B, doc())).rejects.toThrow();
    });
    const r = await db.query("select total_satang from public.documents where id = $1", [DOC_B]);
    expect(r.rows[0].total_satang).toBe("1500000");
  });

  it("A สร้างเอกสารที่อ้างลูกค้าของ B ไม่ได้", async () => {
    await asUser(USER_A, async () => {
      await expect(save(null, doc({ customer_id: CUSTOMER_B }))).rejects.toThrow();
    });
  });

  it("ไม่มีรายการ หรือยอดหักมากกว่ายอดรวม ไม่ได้", async () => {
    await asUser(USER_A, async () => {
      await expect(save(null, doc(), [])).rejects.toThrow();
    });
    await asUser(USER_A, async () => {
      await expect(save(null, doc({ withholding_satang: 20000 }))).rejects.toThrow();
    });
  });
});
