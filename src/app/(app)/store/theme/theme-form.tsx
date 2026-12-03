"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { STORE_THEMES, STORE_THEME_IDS, type ColorScheme, type StoreThemeId } from "@/config/store-themes";
import { updateStoreTheme } from "../actions";

const SCHEMES: [ColorScheme, string][] = [
  ["auto", "ตามเครื่องผู้ชม"],
  ["light", "สว่าง"],
  ["dark", "มืด"],
];

function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? (
    <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
      {error}
    </p>
  ) : null;
}

export function ThemeForm({
  theme,
  colorScheme,
  primaryColor,
  badgeHidden,
  canUseAllThemes,
  canHideBadge,
}: {
  theme: StoreThemeId;
  colorScheme: ColorScheme;
  primaryColor: string | null;
  badgeHidden: boolean;
  canUseAllThemes: boolean;
  canHideBadge: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateStoreTheme, {});
  const [selected, setSelected] = useState<StoreThemeId>(theme);
  const [custom, setCustom] = useState(!!primaryColor);
  const e = state.errors ?? {};
  const v = state.values;
  return (
    <form action={action} className="space-y-6" noValidate>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <fieldset className="space-y-3" aria-describedby={e.theme ? "theme-error" : undefined}>
        <legend className="font-medium">ธีม</legend>
        <FieldError id="theme" error={e.theme} />
        <div className="grid grid-cols-2 gap-3">
          {STORE_THEME_IDS.map((id) => {
            const t = STORE_THEMES[id];
            const locked = t.pro && !canUseAllThemes && id !== theme;
            return (
              <label
                key={id}
                className={`relative block cursor-pointer rounded-2xl border-2 p-3 ${selected === id ? "border-primary" : "border-border"} ${locked ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <input type="radio" name="theme" value={id} checked={selected === id} disabled={locked} onChange={() => setSelected(id)} className="sr-only" />
                <span aria-hidden className="mb-2 flex h-14 flex-col justify-end gap-1 p-2" style={{ background: t.light.bg, borderRadius: t.radius, border: `1px solid ${t.light.border}` }}>
                  <span className="h-3" style={{ background: t.primary, borderRadius: t.radius }} />
                  <span className="h-3" style={{ background: t.light.surface, border: `1px solid ${t.light.border}`, borderRadius: t.radius }} />
                </span>
                <span className="flex items-center gap-2 font-medium">
                  {t.name}
                  {t.pro ? <span className="rounded-full bg-primary-soft px-2 text-xs font-semibold text-primary">Pro</span> : null}
                </span>
                <span className="block text-sm text-muted">{t.description}</span>
              </label>
            );
          })}
        </div>
        {!canUseAllThemes ? (
          <p className="text-sm text-muted">
            แพ็กเกจฟรีใช้ได้ 2 ธีมพื้นฐาน{" "}
            <Link href="/settings/billing" className="font-medium text-primary underline">
              อัปเกรดเป็น Pro
            </Link>{" "}
            เพื่อใช้ทุกธีม
          </p>
        ) : null}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-medium">โหมดสี</legend>
        <div className="grid grid-cols-3 gap-2">
          {SCHEMES.map(([value, label]) => (
            <label key={value} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border px-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
              <input type="radio" name="color_scheme" value={value} defaultChecked={(v?.color_scheme ?? colorScheme) === value} className="h-4 w-4 accent-[var(--primary)]" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-2">
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="custom_color" checked={custom} onChange={(ev) => setCustom(ev.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
          <span className="font-medium">ใช้สีหลักของร้านเอง</span>
        </label>
        {custom ? (
          <div className="flex items-center gap-3">
            <label htmlFor="primary_color" className="sr-only">
              สีหลัก
            </label>
            <input
              id="primary_color"
              name="primary_color"
              type="color"
              defaultValue={v?.primary_color ?? primaryColor ?? STORE_THEMES[selected].primary}
              className="h-12 w-20 cursor-pointer rounded-lg border border-border bg-surface"
              aria-describedby={e.primary_color ? "primary_color-error" : undefined}
            />
            <span className="text-sm text-muted">สีปุ่มและแถบหัวร้าน ตัวอักษรบนปุ่มจะปรับเป็นขาวหรือดำให้อ่านง่ายอัตโนมัติ</span>
          </div>
        ) : null}
        <FieldError id="primary_color" error={e.primary_color} />
      </div>

      <div className="space-y-1">
        <label className={`flex items-start gap-3 rounded-xl border border-border p-4 ${!canHideBadge && !badgeHidden ? "opacity-60" : ""}`}>
          <input type="checkbox" name="brand_badge_hidden" defaultChecked={v ? v.brand_badge_hidden === "on" : badgeHidden} disabled={!canHideBadge && !badgeHidden} className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" />
          <span>
            <span className="block font-medium">ซ่อนป้าย &quot;สร้างร้านด้วย เก็บเงินง่าย&quot; ท้ายร้าน</span>
            <span className="block text-sm text-muted">{canHideBadge ? "ใช้ได้เพราะคุณใช้แพ็กเกจ Pro" : "ใช้ได้กับแพ็กเกจ Pro"}</span>
          </span>
        </label>
        <FieldError id="brand_badge_hidden" error={e.brand_badge_hidden} />
      </div>

      <Button type="submit" size="lg" loading={pending}>
        บันทึก
      </Button>
    </form>
  );
}
