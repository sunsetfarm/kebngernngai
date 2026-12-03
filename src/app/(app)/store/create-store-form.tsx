"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { createStore } from "./actions";

export function CreateStoreForm({ suggested, businessName, siteHost }: { suggested: string; businessName: string; siteHost: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createStore, {});
  const e = state.errors ?? {};
  const v = state.values;
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField id="display_name" label="ชื่อร้านที่แสดง" defaultValue={v?.display_name ?? businessName} maxLength={80} error={e.display_name} />
      <TextField
        id="username"
        label="ชื่อร้านในลิงก์"
        defaultValue={v?.username ?? suggested}
        placeholder="เช่น baankanom"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={30}
        hint={`ลิงก์ร้านจะเป็น ${siteHost}/@ชื่อนี้ ใช้ a-z, 0-9 และขีดกลาง 3-30 ตัว`}
        error={e.username}
      />
      <Button type="submit" size="lg" loading={pending}>
        สร้างร้าน
      </Button>
    </form>
  );
}
