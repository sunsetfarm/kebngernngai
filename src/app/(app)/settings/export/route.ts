import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { exportMyData } from "@/lib/account/export";
import { rateLimit } from "@/lib/rate-limit";
import { todayInBangkok } from "@/lib/date-th";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("ต้องเข้าสู่ระบบ", { status: 401 });
  if (!(await rateLimit(`export:${user.id}`, 10, 3600))) {
    return new NextResponse("ส่งออกบ่อยเกินไป ลองใหม่ภายหลัง", { status: 429 });
  }
  const data = await exportMyData({ id: user.id, email: user.email ?? null });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="kebngernngai-export-${todayInBangkok()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
