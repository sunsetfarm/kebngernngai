"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { deleteCustomer } from "./actions";

/** ลบแบบ 2 จังหวะ (ไม่ใช้ dialog ของ browser) */
export function DeleteCustomer({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(deleteCustomer, {});
  if (!confirming) {
    return (
      <Button type="button" variant="ghost" className="text-danger" onClick={() => setConfirming(true)}>
        <Trash2 aria-hidden size={18} /> ลบลูกค้า
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-xl border border-danger/40 bg-danger-soft p-4">
      <input type="hidden" name="id" value={id} />
      <p>
        ลบ <strong>{name}</strong> ใช่ไหม? ลบแล้วกู้คืนไม่ได้
      </p>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
          ยกเลิก
        </Button>
        <Button type="submit" variant="danger" loading={pending}>
          ยืนยันลบ
        </Button>
      </div>
    </form>
  );
}
