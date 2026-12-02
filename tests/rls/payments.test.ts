/**
 * เฟส 3: สถานะเอกสารคำนวณจากการรับเงิน, audit trail, rate limit
 */
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const USER_A = "aaaaaaaa-0000-4000-8000-000000000001";
const BIZ_A = "a0000000-0000-4000-8000-00000000000a";
const DOC_A = "d0000000-0000-4000-8000-0000000000a1"; // ใบแจ้งหนี้ 1,250.00 สถานะ sent

let db: Client;
beforeAll(async () => {
  db = new Client({ connectionString: DB_URL });
  await db.connect();
});
afterAll(async () => {
  await db?.end();
});

async function tx<T>(fn: () => Promise<T>, user: string | null = USER_A): Promise<T> {
  await db.query("begin");
  try {
    if (user) {
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user, role: "authenticated" })]);
      await db.query("set local role authenticated");
    }
    return await fn();
  } finally {
    await db.query("rollback");
  }
}

const status = async () => (await db.query("select status from public.documents where id = $1", [DOC_A])).rows[0].status;
const pay = (amount: number, confirmed = true) =>
  db.query(
    `insert into public.payments (document_id, business_id, amount_satang, method, confirmed_at)
     values ($1, $2, $3, 'transfer', ${confirmed ? "now()" : "null"}) returning id`,
    [DOC_A, BIZ_A, amount],
  );

describe("สถานะจากการรับเงิน", () => {
  it("จ่ายบางส่วน -> partially_paid, จ่ายครบ -> paid", async () => {
    await tx(async () => {
      await pay(50000);
      expect(await status()).toBe("partially_paid");
      await pay(75000);
      expect(await status()).toBe("paid");
    });
  });

  it("สลิปที่ยังไม่ยืนยันไม่เปลี่ยนสถานะ ยืนยันแล้วจึงเปลี่ยน", async () => {
    await tx(async () => {
      const p = await pay(125000, false);
      expect(await status()).toBe("sent");
      await db.query("update public.payments set confirmed_at = now() where id = $1", [p.rows[0].id]);
      expect(await status()).toBe("paid");
    });
  });

  it("ลบการรับเงินแล้วกลับเป็นส่งแล้ว", async () => {
    await tx(async () => {
      const p = await pay(125000);
      expect(await status()).toBe("paid");
      await db.query("delete from public.payments where id = $1", [p.rows[0].id]);
      expect(await status()).toBe("sent");
    });
  });

  it("เอกสารที่ยกเลิกแล้วไม่เปลี่ยนสถานะ", async () => {
    await tx(async () => {
      await db.query("update public.documents set status = 'cancelled' where id = $1", [DOC_A]);
      await pay(125000);
      expect(await status()).toBe("cancelled");
    });
  });

  it("ยืนยันและปฏิเสธพร้อมกันไม่ได้", async () => {
    await expect(
      tx(async () => {
        const p = await pay(100, false);
        await db.query("update public.payments set confirmed_at = now(), rejected_at = now() where id = $1", [p.rows[0].id]);
      }),
    ).rejects.toThrow();
  });
});

describe("audit trail", () => {
  it("ทุกการเปลี่ยนสถานะถูกบันทึกพร้อมผู้ทำ", async () => {
    await tx(async () => {
      await pay(50000);
      await pay(75000);
      const log = await db.query(
        "select actor_id, actor_type, details from public.audit_log where entity_id = $1 and action = 'status_changed' order by id",
        [DOC_A],
      );
      expect(log.rows.map((r: { details: { to: string } }) => r.details.to)).toEqual(["partially_paid", "paid"]);
      expect(log.rows[0].actor_id).toBe(USER_A);
      expect(log.rows[0].actor_type).toBe("owner");
    });
  });

  it("การเปลี่ยนจาก server ที่ไม่มีผู้ใช้ (หน้าลูกค้า) บันทึกเป็น customer", async () => {
    await tx(async () => {
      await db.query("update public.documents set status = 'viewed' where id = $1", [DOC_A]);
      const log = await db.query(
        "select actor_type from public.audit_log where entity_id = $1 and action = 'status_changed'",
        [DOC_A],
      );
      expect(log.rows[0].actor_type).toBe("customer");
    }, null);
  });

  it("ผู้ใช้เรียกฟังก์ชันคำนวณสถานะตรงๆ ไม่ได้", async () => {
    await expect(tx(() => db.query("select public.recompute_document_status($1)", [DOC_A]))).rejects.toThrow();
  });
});

describe("rate limit", () => {
  it("เกินโควตาแล้วคืน false", async () => {
    await tx(async () => {
      await db.query("set local role service_role");
      const key = `test-${Date.now()}`;
      const results: boolean[] = [];
      for (let i = 0; i < 4; i++) {
        const r = await db.query("select public.hit_rate_limit($1, 3, 60) as ok", [key]);
        results.push(r.rows[0].ok);
      }
      expect(results).toEqual([true, true, true, false]);
    }, null);
  });

  it("ผู้ใช้ทั่วไปเรียกไม่ได้", async () => {
    await expect(tx(() => db.query("select public.hit_rate_limit('x', 1, 60)"))).rejects.toThrow();
  });
});
