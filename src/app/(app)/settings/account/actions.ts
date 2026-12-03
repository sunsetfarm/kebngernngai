"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getMyStore } from "@/lib/data/store";
import { storeCacheTag } from "@/lib/store/public-data";
import { requireUser, getMyBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { deleteAccount } from "@/lib/account/delete";
import { formString } from "@/lib/validation/common";
import type { FormState } from "@/lib/form-state";

export async function deleteMyAccount(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const business = await getMyBusiness();
  const expected = business?.name ?? "ลบบัญชี";
  if (formString(fd, "confirm").trim() !== expected) {
    return { errors: { confirm: `พิมพ์ "${expected}" ให้ตรงเพื่อยืนยัน` } };
  }
  // หน้าร้านที่ cache ไว้ต้องหายไปพร้อมบัญชี
  const store = await getMyStore();
  try {
    await deleteAccount(user.id, business?.id ?? null);
  } catch {
    return { message: "ลบบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง หรือติดต่อเรา" };
  }
  if (store) {
    updateTag(storeCacheTag(store.username));
    updateTag("stores:sitemap");
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
