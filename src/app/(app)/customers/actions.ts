"use server";

import { QUOTA_MESSAGE } from "@/config/plans";
import { redirect } from "next/navigation";
import { requireOnboardedBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { customerSchema } from "@/lib/validation/customer";
import { formString, uuidSchema } from "@/lib/validation/common";
import { fieldErrors } from "@/lib/validation/onboarding";
import type { FormState } from "@/lib/form-state";

function parse(fd: FormData) {
  return customerSchema.safeParse({
    name: formString(fd, "name"),
    phone: formString(fd, "phone"),
    line_id: formString(fd, "line_id"),
    email: formString(fd, "email"),
    address: formString(fd, "address"),
    tax_id: formString(fd, "tax_id"),
    note: formString(fd, "note"),
  });
}

export async function saveCustomer(_prev: FormState, fd: FormData): Promise<FormState> {
  const { business } = await requireOnboardedBusiness();
  const parsed = parse(fd);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "กรอกข้อมูลไม่ครบหรือไม่ถูกต้อง" };

  const supabase = await createClient();
  const idRaw = formString(fd, "id");
  let id: string;

  if (idRaw) {
    const idParsed = uuidSchema.safeParse(idRaw);
    if (!idParsed.success) return { message: "ไม่พบลูกค้านี้" };
    const { data, error } = await supabase
      .from("customers")
      .update(parsed.data)
      .eq("id", idParsed.data)
      .select("id")
      .maybeSingle();
    if (error || !data) return { message: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
    id = data.id;
  } else {
    const { data, error } = await supabase
      .from("customers")
      .insert({ ...parsed.data, business_id: business.id })
      .select("id")
      .single();
    if (error?.code === "KGQ02") return { message: QUOTA_MESSAGE.customers };
    if (error || !data) return { message: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
    id = data.id;
  }

  // กลับไปหน้าที่เรียกมา (เช่น หน้าสร้างเอกสาร) ถ้ามี
  const returnTo = formString(fd, "returnTo");
  if (returnTo.startsWith("/documents/new")) {
    redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}customer=${id}`);
  }
  redirect(`/customers/${id}`);
}

export async function deleteCustomer(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOnboardedBusiness();
  const id = uuidSchema.safeParse(formString(fd, "id"));
  if (!id.success) return { message: "ไม่พบลูกค้านี้" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("customers").delete({ count: "exact" }).eq("id", id.data);
  if (error?.code === "23503") {
    return { message: "ลูกค้านี้มีเอกสารอยู่ จึงลบไม่ได้ (เพื่อเก็บประวัติเอกสารไว้)" };
  }
  if (error || !count) return { message: "ลบไม่สำเร็จ ลองใหม่อีกครั้ง" };
  redirect("/customers?deleted=1");
}
