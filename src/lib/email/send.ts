import "server-only";
import type { EmailContent } from "./templates";

/**
 * ส่งอีเมลผ่าน Resend (free tier) ถ้าตั้ง RESEND_API_KEY
 * ไม่ตั้ง = ไม่ส่ง แค่ log (ในเครื่อง) การแจ้งเตือนเป็นแบบ best-effort ไม่ทำให้งานหลักล้ม
 */
export async function sendEmail(to: string, content: EmailContent): Promise<"sent" | "skipped" | "failed"> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") console.info(`[email:skipped] to=${to} subject=${content.subject}`);
    return "skipped";
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: content.subject, text: content.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("[email] send failed", res.status);
      return "failed";
    }
    return "sent";
  } catch (e) {
    console.error("[email] send error", e instanceof Error ? e.message : e);
    return "failed";
  }
}
