import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppLogo } from "@/components/layout/logo";
import { Card, PageSkeleton } from "@/components/ui/card";
import { safeNextPath } from "@/lib/safe-redirect";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

// แสดงปุ่ม Google เมื่อเปิด provider ใน Supabase แล้วเท่านั้น (ตั้ง NEXT_PUBLIC_GOOGLE_LOGIN=on)
const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "on";

const ERRORS: Record<string, string> = {
  google: "เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง",
  link: "ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่ได้เลย",
};

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : null);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  return <LoginForm next={next} initialError={error} googleEnabled={GOOGLE_ENABLED} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-10">
      <Link href="/" className="self-start">
        <AppLogo />
      </Link>
      <div>
        <h1 className="text-2xl font-bold">เข้าสู่ระบบ / สมัครใช้งาน</h1>
        <p className="text-muted">ใช้อีเมล{GOOGLE_ENABLED ? "หรือบัญชี Google" : ""}ได้เลย ไม่ต้องตั้งรหัสผ่าน ถ้ายังไม่มีบัญชีระบบจะสร้างให้อัตโนมัติ</p>
      </div>
      <Card>
        <Suspense fallback={<PageSkeleton />}>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </Card>
      <p className="text-center text-sm text-muted">
        การใช้งานถือว่าคุณได้อ่าน <Link className="underline" href="/terms">ข้อตกลงการใช้งาน</Link> และ{" "}
        <Link className="underline" href="/privacy">นโยบายความเป็นส่วนตัว</Link>
      </p>
    </main>
  );
}
