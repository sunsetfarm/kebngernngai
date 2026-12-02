"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import type { FormState } from "@/lib/form-state";
import { addItemTemplate } from "../actions";

export function AddTemplateForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addItemTemplate, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-3" noValidate>
      <TextField id="name" label="ชื่อสินค้า / บริการ" error={e.name} maxLength={300} />
      <div className="grid grid-cols-2 gap-3">
        <TextField id="unit" label="หน่วย" optional error={e.unit} maxLength={30} />
        <TextField id="price" label="ราคา (บาท)" inputMode="decimal" error={e.price} />
      </div>
      {state.message ? <p className="text-danger">{state.message}</p> : null}
      <Button type="submit" loading={pending}>
        เพิ่มรายการ
      </Button>
    </form>
  );
}
