"use server";

import { redirect } from "next/navigation";
import { requireOnboardedBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EXTENSION, sniffFileType } from "@/lib/file-sniff";
import { parseBahtToSatang } from "@/lib/money";
import { businessSettingsSchema, itemTemplateSchema } from "@/lib/validation/business";
import { formString, uuidSchema } from "@/lib/validation/common";
import { fieldErrors, LOGO_MIME_TYPES, validateLogo } from "@/lib/validation/onboarding";
import type { FormState } from "@/lib/form-state";

export async function saveBusinessSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user, business } = await requireOnboardedBusiness();
  const parsed = businessSettingsSchema.safeParse({
    name: formString(fd, "name"),
    kind: formString(fd, "kind"),
    promptpay_id: formString(fd, "promptpay_id"),
    address: formString(fd, "address"),
    tax_id: formString(fd, "tax_id"),
    phone: formString(fd, "phone"),
    vat_registered: fd.get("vat_registered") === "on",
    number_prefix_quotation: formString(fd, "number_prefix_quotation"),
    number_prefix_invoice: formString(fd, "number_prefix_invoice"),
    number_prefix_receipt: formString(fd, "number_prefix_receipt"),
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "ข้อมูลไม่ครบหรือไม่ถูกต้อง" };
  const d = parsed.data;

  const supabase = await createClient();
  const update: Record<string, unknown> = {
    name: d.name,
    kind: d.kind,
    promptpay_id: d.promptpay_id.value,
    promptpay_type: d.promptpay_id.type,
    address: d.address,
    tax_id: d.tax_id,
    phone: d.phone,
    vat_registered: d.vat_registered,
    number_prefix_quotation: d.number_prefix_quotation,
    number_prefix_invoice: d.number_prefix_invoice,
    number_prefix_receipt: d.number_prefix_receipt,
  };

  const logo = fd.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const err = validateLogo(logo);
    if (err) return { errors: { logo: err } };
    const bytes = new Uint8Array(await logo.arrayBuffer());
    const type = sniffFileType(bytes);
    if (!type || !(LOGO_MIME_TYPES as readonly string[]).includes(type)) return { errors: { logo: "ไฟล์โลโก้ไม่ใช่รูปภาพที่รองรับ" } };
    const path = `${business.id}/logo-${Date.now()}.${EXTENSION[type]}`;
    const { error } = await supabase.storage.from("logos").upload(path, bytes, { contentType: type });
    if (error) return { errors: { logo: "อัปโหลดโลโก้ไม่สำเร็จ" } };
    update.logo_path = path;
    if (business.logo_path) await supabase.storage.from("logos").remove([business.logo_path]);
  } else if (fd.get("remove_logo") === "on" && business.logo_path) {
    await supabase.storage.from("logos").remove([business.logo_path]);
    update.logo_path = null;
  }

  const { error } = await supabase.from("businesses").update(update).eq("id", business.id);
  if (error) return { message: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  await supabase.from("audit_log").insert({
    business_id: business.id,
    actor_id: user.id,
    entity_type: "business",
    entity_id: business.id,
    action: "settings_updated",
    details: { vat_registered: d.vat_registered },
  });
  redirect("/settings?saved=1");
}

export async function addItemTemplate(_prev: FormState, fd: FormData): Promise<FormState> {
  const { business } = await requireOnboardedBusiness();
  const parsed = itemTemplateSchema.safeParse({ name: formString(fd, "name"), unit: formString(fd, "unit"), price: formString(fd, "price") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const price = parseBahtToSatang(parsed.data.price);
  if (price === null || price < 0) return { errors: { price: "ราคาไม่ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)" } };
  const supabase = await createClient();
  const { error } = await supabase
    .from("item_templates")
    .insert({ business_id: business.id, name: parsed.data.name, unit: parsed.data.unit, unit_price_satang: price });
  if (error) return { message: "บันทึกไม่สำเร็จ" };
  redirect("/settings/templates?added=1");
}

export async function deleteItemTemplate(fd: FormData) {
  await requireOnboardedBusiness();
  const id = uuidSchema.safeParse(formString(fd, "id"));
  if (id.success) {
    const supabase = await createClient();
    await supabase.from("item_templates").delete().eq("id", id.data);
  }
  redirect("/settings/templates");
}
