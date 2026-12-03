"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { DEFAULT_BOOKING_LABEL, type EditableBlockType } from "@/lib/store/blocks";
import { saveBlock } from "../actions";

type Values = Record<string, string>;

export function BlockForm({ type, id, values: initial = {} }: { type: EditableBlockType; id?: string; values?: Values }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBlock, {});
  const e = state.errors ?? {};
  const values = state.values ?? initial;
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="type" value={type} />
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}

      {type === "link" ? (
        <>
          <TextField id="label" label="ข้อความบนปุ่ม" defaultValue={values.label} maxLength={80} placeholder="เช่น ดูผลงานทั้งหมด" error={e.label} />
          <TextField id="url" label="ลิงก์" type="url" inputMode="url" autoCapitalize="none" placeholder="https://" defaultValue={values.url} error={e.url} />
        </>
      ) : null}

      {type === "text" ? (
        <>
          <TextField id="heading" label="หัวข้อ" optional defaultValue={values.heading} maxLength={100} error={e.heading} />
          <TextAreaField id="body" label="ข้อความ" optional defaultValue={values.body} maxLength={1000} rows={5} error={e.body} />
        </>
      ) : null}

      {type === "youtube" ? (
        <>
          <TextField
            id="url"
            label="ลิงก์วิดีโอ YouTube"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            placeholder="https://youtu.be/..."
            defaultValue={values.url}
            error={e.url}
            hint="วางลิงก์จากปุ่มแชร์ของ YouTube ได้เลย รองรับ Shorts"
          />
          <TextField id="title" label="ชื่อวิดีโอ" optional defaultValue={values.title} maxLength={100} error={e.title} hint="ใช้เป็นคำอธิบายสำหรับโปรแกรมอ่านหน้าจอ" />
        </>
      ) : null}

      {type === "booking" ? (
        <>
          <TextField id="label" label="ข้อความบนปุ่ม" defaultValue={values.label ?? DEFAULT_BOOKING_LABEL} maxLength={80} error={e.label} />
          <TextField id="description" label="คำอธิบายเหนือปุ่ม" optional defaultValue={values.description} maxLength={200} placeholder="เช่น รับงานออกแบบโลโก้ ตอบภายใน 24 ชม." error={e.description} />
          <TextField
            id="url"
            label="ช่องทางติดต่อ"
            autoCapitalize="none"
            placeholder="ลิงก์ LINE / Messenger, อีเมล หรือเบอร์โทร"
            defaultValue={values.url}
            error={e.url}
            hint="ลูกค้ากดปุ่มแล้วจะเปิดช่องทางนี้ เช่น https://line.me/ti/p/... หรือ 0812345678"
          />
        </>
      ) : null}

      <Button type="submit" size="lg" loading={pending}>
        {id ? "บันทึก" : "เพิ่มบล็อก"}
      </Button>
    </form>
  );
}
