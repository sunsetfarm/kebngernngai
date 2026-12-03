import type { CSSProperties } from "react";
import { CalendarCheck, ExternalLink } from "lucide-react";
import { APP_NAME } from "@/config/app";
import { effectiveStoreTheme, type StoreTheme } from "@/config/store-themes";
import type { ParsedBlock } from "@/lib/store/blocks";
import { HEX_COLOR, readableTextOn, SOCIAL_PLATFORMS } from "@/lib/store/profile";
import type { PublicStore } from "@/lib/store/public-data";
import { YoutubeLite } from "./youtube-lite";

const EXTERNAL_REL = "noopener noreferrer nofollow ugc";

function paletteVars(p: StoreTheme["light"]) {
  return `--s-bg:${p.bg};--s-surface:${p.surface};--s-text:${p.text};--s-muted:${p.muted};--s-border:${p.border};`;
}

/** CSS ของธีม: ค่าทั้งหมดมาจาก config หรือสีที่ตรวจรูปแบบ #RRGGBB แล้ว จึงฝังใน <style> ได้ปลอดภัย */
export function storeThemeCss(store: Pick<PublicStore, "theme" | "isPro" | "primaryColor" | "colorScheme">): string {
  const theme = effectiveStoreTheme(store.theme, store.isPro);
  const primary = store.primaryColor && HEX_COLOR.test(store.primaryColor) ? store.primaryColor : theme.primary;
  const base = `--s-primary:${primary};--s-on-primary:${readableTextOn(primary)};--s-radius:${theme.radius};--s-heading:${theme.headingWeight};`;
  const light = paletteVars(theme.light);
  const dark = paletteVars(theme.dark);
  const extra = ".store-root .s-h{font-weight:var(--s-heading)}";
  if (store.colorScheme === "light") return `.store-root{${base}${light}color-scheme:light}${extra}`;
  if (store.colorScheme === "dark") return `.store-root{${base}${dark}color-scheme:dark}${extra}`;
  return `.store-root{${base}${light}color-scheme:light dark}@media (prefers-color-scheme:dark){.store-root{${dark}}}${extra}`;
}

function buttonStyle(theme: StoreTheme): CSSProperties {
  const common: CSSProperties = { borderRadius: "var(--s-radius)" };
  if (theme.button === "solid") return { ...common, background: "var(--s-primary)", color: "var(--s-on-primary)" };
  if (theme.button === "outline") return { ...common, border: "2px solid var(--s-primary)", color: "var(--s-text)", background: "var(--s-surface)" };
  return { ...common, background: "color-mix(in srgb, var(--s-primary) 16%, var(--s-surface))", color: "var(--s-text)" };
}

function Block({ block, theme }: { block: ParsedBlock; theme: StoreTheme }) {
  const btn = "flex min-h-14 w-full items-center justify-center gap-2 px-5 py-3 text-center font-semibold transition-opacity hover:opacity-90";
  switch (block.type) {
    case "link":
      return (
        <a href={block.config.url} target="_blank" rel={EXTERNAL_REL} className={btn} style={buttonStyle(theme)}>
          <span className="min-w-0 break-words">{block.config.label}</span>
          <ExternalLink aria-hidden size={18} className="shrink-0 opacity-70" />
        </a>
      );
    case "booking": {
      const external = /^https?:/.test(block.config.url);
      return (
        <div className="space-y-2 p-4" style={{ borderRadius: "var(--s-radius)", background: "var(--s-surface)", border: "1px solid var(--s-border)" }}>
          {block.config.description ? <p style={{ color: "var(--s-muted)" }}>{block.config.description}</p> : null}
          <a
            href={block.config.url}
            {...(external ? { target: "_blank", rel: EXTERNAL_REL } : {})}
            className={btn}
            style={buttonStyle({ ...theme, button: "solid" })}
          >
            <CalendarCheck aria-hidden size={20} className="shrink-0" />
            <span className="min-w-0 break-words">{block.config.label}</span>
          </a>
        </div>
      );
    }
    case "text":
      return (
        <section className="space-y-1 px-1 text-center">
          {block.config.heading ? (
            <h2 className="s-h text-xl">
              {block.config.heading}
            </h2>
          ) : null}
          {block.config.body ? (
            <p className="whitespace-pre-line" style={{ color: "var(--s-muted)" }}>
              {block.config.body}
            </p>
          ) : null}
        </section>
      );
    case "youtube":
      return <YoutubeLite videoId={block.config.videoId} title={block.config.title ?? "วิดีโอ YouTube"} />;
  }
}

/** หน้าร้านสาธารณะ ใช้ทั้งที่ /@username และตัวอย่างในหน้าแก้ไข */
export function StoreView({ store, siteUrl, preview = false }: { store: PublicStore; siteUrl: string; preview?: boolean }) {
  const Main = preview ? "div" : "main";
  const theme = effectiveStoreTheme(store.theme, store.isPro);
  const initial = store.displayName.trim().charAt(0) || "?";
  return (
    <div className="store-root flex min-h-full flex-1 flex-col" style={{ background: "var(--s-bg)", color: "var(--s-text)" }}>
      <style>{storeThemeCss(store)}</style>
      <Main id={preview ? undefined : "main"} className="mx-auto w-full max-w-xl flex-1 pb-10">
        <header className="text-center">
          {store.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.coverUrl} alt="" className="aspect-[3/1] w-full object-cover sm:mt-4 sm:rounded-2xl" fetchPriority="high" />
          ) : (
            <div className="h-24" style={{ background: "color-mix(in srgb, var(--s-primary) 22%, var(--s-bg))" }} />
          )}
          <div className="-mt-12 px-5">
            {store.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.avatarUrl} alt={store.displayName} width={96} height={96} className="mx-auto h-24 w-24 rounded-full object-cover" style={{ border: "4px solid var(--s-bg)" }} />
            ) : (
              <div
                aria-hidden
                className="mx-auto flex h-24 w-24 items-center justify-center rounded-full text-4xl font-bold"
                style={{ background: "var(--s-primary)", color: "var(--s-on-primary)", border: "4px solid var(--s-bg)" }}
              >
                {initial}
              </div>
            )}
            <h1 className="s-h mt-3 text-2xl break-words">
              {store.displayName}
            </h1>
            <p className="text-sm" style={{ color: "var(--s-muted)" }}>
              @{store.username}
            </p>
            {store.bio ? <p className="mx-auto mt-3 max-w-md whitespace-pre-line">{store.bio}</p> : null}
            {store.socialLinks.length ? (
              <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label="ช่องทางติดตาม">
                {store.socialLinks.map((l) => (
                  <li key={l.platform}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel={EXTERNAL_REL}
                      className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium"
                      style={{ border: "1px solid var(--s-border)", background: "var(--s-surface)" }}
                    >
                      {SOCIAL_PLATFORMS[l.platform]}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </header>

        <div className="mt-6 space-y-3 px-5">
          {store.blocks.map((b) => (
            <Block key={b.id} block={b} theme={theme} />
          ))}
        </div>
      </Main>
      {store.hideBadge ? null : (
        <footer className="pb-8 text-center text-sm">
          <a
            href={`${siteUrl}/?ref=${encodeURIComponent(store.username)}`}
            className="inline-flex min-h-11 items-center rounded-full px-4"
            style={{ color: "var(--s-muted)", border: "1px solid var(--s-border)" }}
          >
            สร้างร้านด้วย {APP_NAME}
          </a>
        </footer>
      )}
    </div>
  );
}
