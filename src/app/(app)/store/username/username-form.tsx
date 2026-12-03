"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { changeUsername } from "../actions";

export function UsernameForm({ current, remaining, siteHost }: { current: string; remaining: number; siteHost: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeUsername, {});
  const e = state.errors ?? {};
  const v = state.values;
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField
        id="username"
        label="ชื่อร้านในลิงก์ใหม่"
        defaultValue={v?.username ?? current}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={30}
        disabled={remaining <= 0}
        hint={`${siteHost}/@ชื่อนี้ ใช้ a-z, 0-9 และขีดกลาง 3-30 ตัว`}
        error={e.username}
      />
      <Button type="submit" size="lg" loading={pending} disabled={remaining <= 0}>
        เปลี่ยนชื่อ
      </Button>
    </form>
  );
}
