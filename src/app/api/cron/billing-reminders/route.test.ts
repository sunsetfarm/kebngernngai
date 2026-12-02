import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/cron/billing-reminders", () => {
  it("ไม่มี CRON_SECRET หรือ header ผิด = 401", async () => {
    delete process.env.CRON_SECRET;
    expect((await GET(new NextRequest("http://localhost/api/cron/billing-reminders"))).status).toBe(401);
    process.env.CRON_SECRET = "s3cret";
    const bad = new NextRequest("http://localhost/api/cron/billing-reminders", { headers: { authorization: "Bearer nope" } });
    expect((await GET(bad)).status).toBe(401);
  });
});
