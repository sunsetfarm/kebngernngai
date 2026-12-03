import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff, ExternalLink, Palette, Pencil, Plus, Store, UserRound, AtSign } from "lucide-react";
import { Alert, Card, EmptyState, PageSkeleton } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmAction } from "@/components/confirm-action";
import { ShareLink } from "../documents/[id]/share-link";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getMyStore, listMyBlocks, type MyBlock } from "@/lib/data/store";
import { publicEnv } from "@/lib/env";
import { BLOCK_TYPE_LABEL, EDITABLE_BLOCK_TYPES, parseBlock, type BlockType } from "@/lib/store/blocks";
import { suggestUsername } from "@/lib/store/username";
import { STORE_THEMES } from "@/config/store-themes";
import { deleteBlock, moveBlock, setStorePublished, toggleBlock } from "./actions";
import { CreateStoreForm } from "./create-store-form";

export const metadata: Metadata = { title: "ร้านของฉัน" };

const SAVED: Record<string, string> = {
  created: "สร้างร้านแล้ว เพิ่มบล็อกแล้วกดเผยแพร่ได้เลย",
  profile: "บันทึกโปรไฟล์ร้านแล้ว",
  theme: "บันทึกธีมแล้ว",
  username: "เปลี่ยนชื่อร้านในลิงก์แล้ว ลิงก์เดิมจะใช้ไม่ได้",
  block: "บันทึกบล็อกแล้ว",
  deleted: "ลบบล็อกแล้ว",
  published: "เผยแพร่ร้านแล้ว ใครมีลิงก์ก็เปิดดูได้",
  unpublished: "ปิดร้านชั่วคราวแล้ว",
};

function blockSummary(b: MyBlock): string {
  const p = parseBlock(b);
  if (!p) return BLOCK_TYPE_LABEL[b.type as BlockType] ?? b.type;
  switch (p.type) {
    case "link":
    case "booking":
      return p.config.label;
    case "text":
      return p.config.heading ?? p.config.body ?? "";
    case "youtube":
      return p.config.title ?? `youtu.be/${p.config.videoId}`;
  }
}

const iconBtn = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-surface-muted disabled:opacity-30";

async function StoreEditor({ searchParams }: { searchParams: PageProps<"/store">["searchParams"] }) {
  const { business } = await requireOnboardedBusiness();
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  const site = publicEnv.siteUrl();
  const siteHost = site.replace(/^https?:\/\//, "");

  if (!store) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">สร้างร้านในไบโอ</h1>
        <p className="text-muted">
          หน้าร้านหน้าเดียวสำหรับใส่ในไบโอ IG, TikTok หรือ LINE รวมลิงก์ วิดีโอ และปุ่มขอจองงานไว้ที่เดียว (ขายสินค้าและรับเงินผ่านพร้อมเพย์จะเปิดในขั้นถัดไป)
        </p>
        <Card>
          <CreateStoreForm suggested={suggestUsername(business.name)} businessName={business.name.slice(0, 80)} siteHost={siteHost} />
        </Card>
      </div>
    );
  }

  const blocks = await listMyBlocks(store.id);
  const url = `${site}/@${store.username}`;
  const saved = typeof sp.saved === "string" ? SAVED[sp.saved] : sp.created === "1" ? SAVED.created : undefined;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">ร้านของฉัน</h1>
      {saved ? <Alert tone="success">{saved}</Alert> : null}
      {sp.error === "1" ? <Alert tone="danger">บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง</Alert> : null}
      {store.suspended_at ? <Alert tone="danger">ร้านนี้ถูกระงับการแสดงผล ติดต่อทีมงานเพื่อสอบถาม</Alert> : null}

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">ลิงก์ร้าน</p>
            <p className="truncate font-semibold">{siteHost}/@{store.username}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${store.is_published ? "bg-accent-soft text-foreground" : "bg-surface-muted text-muted"}`}
          >
            {store.is_published ? "เผยแพร่แล้ว" : "ยังไม่เผยแพร่"}
          </span>
        </div>
        {store.is_published ? <ShareLink url={url} message={`ร้าน ${store.display_name}`} /> : null}
        <a href={`/store/preview`} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 font-semibold hover:bg-surface-muted">
          <ExternalLink aria-hidden size={18} /> {store.is_published ? "ดูหน้าร้าน" : "ดูตัวอย่างหน้าร้าน"}
        </a>
        <form action={setStorePublished}>
          <input type="hidden" name="publish" value={store.is_published ? "0" : "1"} />
          <Button type="submit" variant={store.is_published ? "secondary" : "primary"} size="lg">
            {store.is_published ? "ปิดร้านชั่วคราว" : "เผยแพร่ร้าน"}
          </Button>
        </form>
        {!store.is_published ? <p className="text-sm text-muted">ก่อนเผยแพร่ มีแค่คุณที่เห็นหน้าตัวอย่างนี้ คนอื่นเปิดลิงก์จะเจอหน้า &quot;ไม่พบหน้านี้&quot;</p> : null}
      </Card>

      <nav aria-label="ตั้งค่าร้าน" className="overflow-hidden rounded-2xl border border-border bg-surface">
        {[
          { href: "/store/profile", icon: UserRound, label: "โปรไฟล์และลิงก์โซเชียล", sub: store.display_name },
          { href: "/store/theme", icon: Palette, label: "ธีมและสี", sub: STORE_THEMES[store.theme]?.name ?? store.theme },
          { href: "/store/username", icon: AtSign, label: "ชื่อร้านในลิงก์", sub: `@${store.username}` },
        ].map(({ href, icon: Icon, label, sub }) => (
          <Link key={href} href={href} className="flex min-h-16 items-center gap-3 border-b border-border px-4 last:border-b-0 hover:bg-surface-muted">
            <Icon aria-hidden size={22} className="shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{label}</span>
              <span className="block truncate text-sm text-muted">{sub}</span>
            </span>
            <ChevronRight aria-hidden size={20} className="text-muted" />
          </Link>
        ))}
      </nav>

      <section className="space-y-3" aria-labelledby="blocks-heading">
        <h2 id="blocks-heading" className="text-lg font-semibold">
          บล็อกบนหน้าร้าน
        </h2>
        {blocks.length ? (
          <ol className="space-y-2">
            {blocks.map((b, i) => {
              const label = BLOCK_TYPE_LABEL[b.type as BlockType] ?? b.type;
              const summary = blockSummary(b);
              return (
                <li key={b.id} id={`block-${b.id}`} className={`rounded-2xl border border-border bg-surface p-3 ${b.is_visible ? "" : "opacity-70"}`}>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 px-1">
                      <p className="text-sm text-muted">
                        {label}
                        {b.is_visible ? "" : " · ซ่อนอยู่"}
                      </p>
                      <p className="truncate font-medium">{summary}</p>
                    </div>
                    <Link href={`/store/blocks/${b.id}`} className={iconBtn} aria-label={`แก้ไข ${summary}`}>
                      <Pencil aria-hidden size={20} />
                    </Link>
                  </div>
                  <div className="mt-1 flex items-center gap-1 border-t border-border pt-1">
                    <form action={moveBlock}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="dir" value="up" />
                      <button type="submit" className={iconBtn} disabled={i === 0} aria-label={`เลื่อน ${summary} ขึ้น`}>
                        <ArrowUp aria-hidden size={20} />
                      </button>
                    </form>
                    <form action={moveBlock}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="dir" value="down" />
                      <button type="submit" className={iconBtn} disabled={i === blocks.length - 1} aria-label={`เลื่อน ${summary} ลง`}>
                        <ArrowDown aria-hidden size={20} />
                      </button>
                    </form>
                    <form action={toggleBlock}>
                      <input type="hidden" name="id" value={b.id} />
                      <button type="submit" className={`${iconBtn} gap-1 px-2 text-sm`} aria-label={`${b.is_visible ? "ซ่อน" : "แสดง"} ${summary}`}>
                        {b.is_visible ? <Eye aria-hidden size={20} /> : <EyeOff aria-hidden size={20} />}
                        {b.is_visible ? "แสดงอยู่" : "ซ่อนอยู่"}
                      </button>
                    </form>
                    <div className="ml-auto">
                      <ConfirmAction action={deleteBlock} fields={{ id: b.id }} label="ลบ" question="ลบบล็อกนี้?" confirmLabel="ลบเลย" />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <EmptyState icon={<Store size={40} />} title="ยังไม่มีบล็อก" description="เพิ่มปุ่มลิงก์ ข้อความ วิดีโอ หรือปุ่มขอจองงาน" />
        )}
        <div className="grid grid-cols-2 gap-2">
          {EDITABLE_BLOCK_TYPES.map((t) => (
            <ButtonLink key={t} href={`/store/blocks/new?type=${t}`} variant="secondary" className="h-auto min-h-14 py-2 text-left text-sm">
              <Plus aria-hidden size={18} className="shrink-0" /> {BLOCK_TYPE_LABEL[t]}
            </ButtonLink>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function StorePage({ searchParams }: PageProps<"/store">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StoreEditor searchParams={searchParams} />
    </Suspense>
  );
}
