"use client";

import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import { sendMagicLink, signInWithGoogle, verifyEmailCode, type CodeState, type LoginState } from "./actions";

export function LoginForm({ next, initialError, googleEnabled }: { next: string; initialError?: string; googleEnabled: boolean }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent" && state.email) {
    return <CodeStep email={state.email} next={next} />;
  }

  return (
    <div className="space-y-6">
      {initialError ? <Alert tone="danger">{initialError}</Alert> : null}

      {googleEnabled ? (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <Button type="submit" variant="secondary" size="lg">
              <GoogleIcon />
              เข้าสู่ระบบด้วย Google
            </Button>
          </form>

          <div className="flex items-center gap-3 text-sm text-muted" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            หรือ
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}

      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        <TextField
          id="email"
          type="email"
          label="อีเมล"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          required
          defaultValue={state.email}
          error={state.status === "error" ? state.message : undefined}
          hint="เราจะส่งลิงก์เข้าสู่ระบบให้ทางอีเมล ไม่ต้องจำรหัสผ่าน"
        />
        <Button type="submit" size="lg" loading={pending}>
          {pending ? "กำลังส่งลิงก์..." : "รับลิงก์เข้าสู่ระบบ"}
        </Button>
      </form>
    </div>
  );
}

/** หลังส่งอีเมล: กดลิงก์ในอีเมล หรือกรอกรหัสตัวเลขจากอีเมลก็ได้ */
function CodeStep({ email, next }: { email: string; next: string }) {
  const [state, action, pending] = useActionState<CodeState, FormData>(verifyEmailCode, {});
  return (
    <div className="space-y-5">
      <div className="space-y-2 text-center">
        <MailCheck aria-hidden className="mx-auto text-accent" size={48} />
        <h2 className="text-xl font-semibold">เช็กอีเมลของคุณ</h2>
        <p className="text-muted">
          เราส่งอีเมลไปที่ <strong className="text-foreground">{email}</strong> แล้ว กดลิงก์ในอีเมล หรือกรอกรหัสจากอีเมลด้านล่าง
          (ถ้าไม่เจอ ลองดูในโฟลเดอร์จดหมายขยะ)
        </p>
      </div>
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <TextField
          id="code"
          label="รหัสจากอีเมล"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={12}
          placeholder="123456"
          error={state.message}
          hint="ใช้ได้เมื่อเปิดอีเมลคนละเครื่อง หรือกดลิงก์แล้วไม่เข้า"
        />
        <Button type="submit" size="lg" loading={pending}>
          เข้าสู่ระบบด้วยรหัส
        </Button>
      </form>
      <p className="text-center text-sm">
        <a href={`/login?next=${encodeURIComponent(next)}`} className="text-primary underline">
          ใช้อีเมลอื่น หรือขออีเมลใหม่
        </a>
      </p>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
