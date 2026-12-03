"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireOnboardedBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMyPlan } from "@/lib/billing/subscription";
import { getMyBlock, getMyStore, listMyBlocks, type MyStore } from "@/lib/data/store";
import { formValues, type FormState } from "@/lib/form-state";
import { formString, uuidSchema } from "@/lib/validation/common";
import { fieldErrors, LOGO_MIME_TYPES } from "@/lib/validation/onboarding";
import { EXTENSION, sniffFileType } from "@/lib/file-sniff";
import { blockConfigFromForm, isEditableBlockType } from "@/lib/store/blocks";
import { HEX_COLOR, socialLinksFromForm } from "@/lib/store/profile";
import { normalizeUsername, usernameError, USERNAME_CHANGE_LIMIT } from "@/lib/store/username";
import { storeCacheTag } from "@/lib/store/public-data";
import { isStoreThemeId, STORE_THEMES } from "@/config/store-themes";

const STORE_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

function refreshPublic(...usernames: string[]) {
  for (const u of usernames) updateTag(storeCacheTag(u));
  updateTag("stores:sitemap");
}

async function requireStore(): Promise<{ store: MyStore; userId: string; businessId: string }> {
  const { user, business } = await requireOnboardedBusiness();
  const store = await getMyStore();
  if (!store) redirect("/store");
  return { store, userId: user.id, businessId: business.id };
}

/** แปลง error จาก trigger ของฐานข้อมูลเป็นข้อความภาษาไทย */
function dbMessage(error: { code?: string; message?: string }): string {
  if (error.code === "23505") return "ชื่อนี้มีร้านอื่นใช้แล้ว ลองชื่ออื่น";
  if (error.code?.startsWith("KGS")) return error.message ?? "บันทึกไม่สำเร็จ";
  return "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง";
}

async function audit(businessId: string, actorId: string, entityId: string, action: string, details: Record<string, unknown> = {}) {
  const supabase = await createClient();
  await supabase.from("audit_log").insert({ business_id: businessId, actor_id: actorId, entity_type: "store", entity_id: entityId, action, details });
}

export async function createStore(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user, business } = await requireOnboardedBusiness();
  const username = normalizeUsername(formString(fd, "username"));
  const displayName = formString(fd, "display_name").trim();
  const errors: Record<string, string> = {};
  const uErr = usernameError(username);
  if (uErr) errors.username = uErr;
  if (!displayName) errors.display_name = "กรอกชื่อร้าน";
  else if (displayName.length > 80) errors.display_name = "ชื่อร้านยาวเกินไป (ไม่เกิน 80 ตัวอักษร)";
  if (Object.keys(errors).length) return { errors, values: formValues(fd) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .insert({ business_id: business.id, username, display_name: displayName })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505" && error.message.includes("business_id")) redirect("/store");
    return error.code === "23505"
      ? { errors: { username: dbMessage(error) }, values: formValues(fd) }
      : { message: dbMessage(error), values: formValues(fd) };
  }
  await audit(business.id, user.id, data.id, "store_created", { username });
  refreshPublic(username);
  redirect("/store?created=1");
}

export async function changeUsername(_prev: FormState, fd: FormData): Promise<FormState> {
  const { store, userId, businessId } = await requireStore();
  const username = normalizeUsername(formString(fd, "username"));
  const uErr = usernameError(username);
  if (uErr) return { errors: { username: uErr }, values: formValues(fd) };
  if (username === store.username) redirect("/store");
  if (store.username_changes >= USERNAME_CHANGE_LIMIT) return { message: `เปลี่ยนชื่อร้านในลิงก์ได้ไม่เกิน ${USERNAME_CHANGE_LIMIT} ครั้ง`, values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase.from("stores").update({ username }).eq("id", store.id);
  if (error)
    return error.code === "23505"
      ? { errors: { username: dbMessage(error) }, values: formValues(fd) }
      : { message: dbMessage(error), values: formValues(fd) };
  await audit(businessId, userId, store.id, "store_username_changed", { from: store.username, to: username });
  refreshPublic(store.username, username);
  redirect("/store?saved=username");
}

async function uploadStoreImage(businessId: string, file: File, kind: "avatar" | "cover"): Promise<{ path?: string; error?: string }> {
  if (file.size > STORE_IMAGE_MAX_BYTES) return { error: "ไฟล์รูปใหญ่เกิน 2 MB" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffFileType(bytes);
  if (!type || !(LOGO_MIME_TYPES as readonly string[]).includes(type)) return { error: "รองรับเฉพาะรูป PNG, JPG หรือ WEBP" };
  const path = `${businessId}/${kind}-${Date.now()}.${EXTENSION[type]}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from("store-media").upload(path, bytes, { contentType: type, cacheControl: "31536000" });
  if (error) return { error: "อัปโหลดรูปไม่สำเร็จ" };
  return { path };
}

export async function updateStoreProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const { store, userId, businessId } = await requireStore();
  const displayName = formString(fd, "display_name").trim();
  const bio = formString(fd, "bio").trim();
  const errors: Record<string, string> = {};
  if (!displayName) errors.display_name = "กรอกชื่อร้าน";
  else if (displayName.length > 80) errors.display_name = "ชื่อร้านยาวเกินไป (ไม่เกิน 80 ตัวอักษร)";
  if (bio.length > 300) errors.bio = "คำอธิบายยาวเกินไป (ไม่เกิน 300 ตัวอักษร)";
  const social = socialLinksFromForm((k) => formString(fd, k));
  Object.assign(errors, social.errors);
  if (Object.keys(errors).length) return { errors, values: formValues(fd) };

  const update: Record<string, unknown> = { display_name: displayName, bio: bio || null, social_links: social.links };
  const toRemove: string[] = [];
  for (const kind of ["avatar", "cover"] as const) {
    const file = fd.get(kind);
    const column = `${kind}_path` as const;
    if (file instanceof File && file.size > 0) {
      const r = await uploadStoreImage(businessId, file, kind);
      if (r.error) return { errors: { [kind]: r.error }, values: formValues(fd) };
      update[column] = r.path;
      if (store[column]) toRemove.push(store[column]);
    } else if (fd.get(`remove_${kind}`) === "on" && store[column]) {
      update[column] = null;
      toRemove.push(store[column]);
    }
  }
  const supabase = await createClient();
  const { error } = await supabase.from("stores").update(update).eq("id", store.id);
  if (error) return { message: dbMessage(error), values: formValues(fd) };
  if (toRemove.length) await supabase.storage.from("store-media").remove(toRemove);
  await audit(businessId, userId, store.id, "store_profile_updated");
  refreshPublic(store.username);
  redirect("/store?saved=profile");
}

export async function updateStoreTheme(_prev: FormState, fd: FormData): Promise<FormState> {
  const { store, userId, businessId } = await requireStore();
  const plan = await getMyPlan();
  const theme = formString(fd, "theme");
  const scheme = formString(fd, "color_scheme");
  const useCustom = fd.get("custom_color") === "on";
  const color = formString(fd, "primary_color").trim();
  const hideBadge = fd.get("brand_badge_hidden") === "on";
  const errors: Record<string, string> = {};
  if (!isStoreThemeId(theme)) errors.theme = "เลือกธีม";
  else if (STORE_THEMES[theme].pro && !plan.limits.storeAllThemes && theme !== store.theme) errors.theme = "ธีมนี้ใช้ได้กับแพ็กเกจ Pro";
  if (!["auto", "light", "dark"].includes(scheme)) errors.color_scheme = "เลือกโหมดสี";
  if (useCustom && !HEX_COLOR.test(color)) errors.primary_color = "สีต้องอยู่ในรูปแบบ #RRGGBB";
  if (hideBadge && !store.brand_badge_hidden && !plan.limits.storeHideBadge) errors.brand_badge_hidden = "การซ่อนป้ายใช้ได้กับแพ็กเกจ Pro";
  if (Object.keys(errors).length) return { errors, values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("stores")
    .update({ theme, color_scheme: scheme, primary_color: useCustom ? color.toLowerCase() : null, brand_badge_hidden: hideBadge })
    .eq("id", store.id);
  if (error) return { message: dbMessage(error), values: formValues(fd) };
  await audit(businessId, userId, store.id, "store_theme_updated", { theme });
  refreshPublic(store.username);
  redirect("/store?saved=theme");
}

export async function setStorePublished(fd: FormData) {
  const { store, userId, businessId } = await requireStore();
  const publish = fd.get("publish") === "1";
  const supabase = await createClient();
  const { error } = await supabase.from("stores").update({ is_published: publish }).eq("id", store.id);
  if (error) redirect("/store?error=1");
  await audit(businessId, userId, store.id, publish ? "store_published" : "store_unpublished");
  refreshPublic(store.username);
  redirect(`/store?saved=${publish ? "published" : "unpublished"}`);
}

export async function saveBlock(_prev: FormState, fd: FormData): Promise<FormState> {
  const { store, userId, businessId } = await requireStore();
  const type = formString(fd, "type");
  if (!isEditableBlockType(type)) return { message: "ชนิดบล็อกไม่ถูกต้อง", values: formValues(fd) };
  const parsed = blockConfigFromForm(type, (k) => formString(fd, k));
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    // youtube: ผู้ใช้กรอกช่อง url แต่ schema ตรวจ videoId
    if (errors.videoId) errors.url = errors.videoId;
    return { errors, values: formValues(fd) };
  }
  const supabase = await createClient();
  const rawId = formString(fd, "id");
  if (rawId) {
    const id = uuidSchema.safeParse(rawId);
    if (!id.success) return { message: "ไม่พบบล็อก", values: formValues(fd) };
    const { error } = await supabase.from("store_blocks").update({ config: parsed.data }).eq("id", id.data).eq("store_id", store.id);
    if (error) return { message: dbMessage(error), values: formValues(fd) };
  } else {
    const blocks = await listMyBlocks(store.id);
    const position = blocks.length ? Math.max(...blocks.map((b) => b.position)) + 1 : 0;
    const { error } = await supabase
      .from("store_blocks")
      .insert({ store_id: store.id, business_id: businessId, type, config: parsed.data, position });
    if (error) return { message: dbMessage(error), values: formValues(fd) };
    await audit(businessId, userId, store.id, "store_block_added", { type });
  }
  refreshPublic(store.username);
  redirect("/store?saved=block");
}

export async function moveBlock(fd: FormData) {
  const { store } = await requireStore();
  const id = formString(fd, "id");
  const dir = formString(fd, "dir") === "up" ? -1 : 1;
  const blocks = await listMyBlocks(store.id);
  const i = blocks.findIndex((b) => b.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= blocks.length) redirect("/store");
  [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
  const supabase = await createClient();
  // ตั้งลำดับใหม่เป็น 0..n-1 เฉพาะบล็อกที่ตำแหน่งเปลี่ยน
  await Promise.all(
    blocks.map((b, idx) => (b.position === idx ? null : supabase.from("store_blocks").update({ position: idx }).eq("id", b.id))),
  );
  refreshPublic(store.username);
  redirect(`/store#block-${id}`);
}

export async function toggleBlock(fd: FormData) {
  const { store } = await requireStore();
  const block = await getMyBlock(formString(fd, "id"));
  if (!block) redirect("/store");
  const supabase = await createClient();
  await supabase.from("store_blocks").update({ is_visible: !block.is_visible }).eq("id", block.id);
  refreshPublic(store.username);
  redirect(`/store#block-${block.id}`);
}

export async function deleteBlock(fd: FormData) {
  const { store, userId, businessId } = await requireStore();
  const block = await getMyBlock(formString(fd, "id"));
  if (!block) redirect("/store");
  const supabase = await createClient();
  await supabase.from("store_blocks").delete().eq("id", block.id);
  await audit(businessId, userId, store.id, "store_block_deleted", { type: block.type });
  refreshPublic(store.username);
  redirect("/store?saved=deleted");
}
