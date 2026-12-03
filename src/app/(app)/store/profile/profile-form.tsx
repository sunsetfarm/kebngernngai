"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { SOCIAL_PLATFORM_IDS, SOCIAL_PLATFORMS, type SocialLink } from "@/lib/store/profile";
import { updateStoreProfile } from "../actions";

function ImageField({ id, label, hint, hasCurrent, error }: { id: string; label: string; hint: string; hasCurrent: boolean; error?: string }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-medium">
        {label} <span className="text-sm font-normal text-muted">({hint})</span>
      </label>
      <input id={id} name={id} type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" aria-describedby={error ? `${id}-error` : undefined} />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {hasCurrent ? (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name={`remove_${id}`} className="h-5 w-5 accent-[var(--primary)]" /> ลบรูปเดิม
        </label>
      ) : null}
    </div>
  );
}

export function ProfileForm({
  displayName,
  bio,
  social,
  hasAvatar,
  hasCover,
}: {
  displayName: string;
  bio: string;
  social: SocialLink[];
  hasAvatar: boolean;
  hasCover: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateStoreProfile, {});
  const e = state.errors ?? {};
  const v = state.values;
  const current = Object.fromEntries(social.map((l) => [l.platform, l.url]));
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      {Object.keys(e).length ? <Alert tone="danger">ตรวจข้อมูลที่ไฮไลต์อีกครั้ง</Alert> : null}
      <TextField id="display_name" label="ชื่อร้านที่แสดง" defaultValue={v?.display_name ?? displayName} maxLength={80} error={e.display_name} />
      <TextAreaField id="bio" label="คำอธิบายสั้นๆ" optional defaultValue={v?.bio ?? bio} maxLength={300} error={e.bio} hint="ไม่เกิน 300 ตัวอักษร แสดงใต้ชื่อร้าน" />
      <ImageField id="avatar" label="รูปโปรไฟล์" hint="สี่เหลี่ยมจัตุรัส PNG/JPG/WEBP ไม่เกิน 2 MB" hasCurrent={hasAvatar} error={e.avatar} />
      <ImageField id="cover" label="รูปปก" hint="แนวนอน 3:1 ไม่เกิน 2 MB" hasCurrent={hasCover} error={e.cover} />
      <fieldset className="space-y-3">
        <legend className="font-medium">ลิงก์โซเชียล</legend>
        <p className="text-sm text-muted">ใส่เฉพาะช่องที่มี เว้นว่างได้</p>
        {SOCIAL_PLATFORM_IDS.map((p) => (
          <TextField
            key={p}
            id={`social_${p}`}
            label={SOCIAL_PLATFORMS[p]}
            optional
            type="url"
            inputMode="url"
            autoCapitalize="none"
            placeholder="https://"
            defaultValue={v?.[`social_${p}`] ?? current[p] ?? ""}
            error={e[`social_${p}`]}
          />
        ))}
      </fieldset>
      <Button type="submit" size="lg" loading={pending}>
        บันทึก
      </Button>
    </form>
  );
}
