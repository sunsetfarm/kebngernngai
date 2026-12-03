import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { APP_NAME } from "@/config/app";
import { effectiveStoreTheme } from "@/config/store-themes";
import { HEX_COLOR, readableTextOn } from "@/lib/store/profile";
import { getPublicStore } from "@/lib/store/public-data";

export const alt = "หน้าร้าน";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  return [{ username: "demo" }];
}

/** ภาพ OG อัตโนมัติของแต่ละร้าน: ชื่อร้าน คำอธิบาย และสีของธีม */
export default async function StoreOgImage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const store = await getPublicStore(username);
  const dir = path.join(process.cwd(), "src/lib/pdf/fonts");
  const [regular, bold] = await Promise.all([
    readFile(path.join(dir, "Sarabun-Regular.ttf")),
    readFile(path.join(dir, "Sarabun-Bold.ttf")),
  ]);
  const theme = effectiveStoreTheme(store?.theme ?? "classic", store?.isPro ?? false);
  const bg = store?.primaryColor && HEX_COLOR.test(store.primaryColor) ? store.primaryColor : theme.primary;
  const fg = readableTextOn(bg);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: bg,
          color: fg,
          fontFamily: "Sarabun",
        }}
      >
        <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.2 }}>{store?.displayName ?? APP_NAME}</div>
        {store ? <div style={{ fontSize: 40, marginTop: 12, opacity: 0.85 }}>{`@${store.username}`}</div> : null}
        {store?.bio ? <div style={{ fontSize: 36, marginTop: 28, lineHeight: 1.4, opacity: 0.95 }}>{store.bio.slice(0, 120)}</div> : null}
        <div style={{ fontSize: 28, marginTop: "auto", opacity: 0.8 }}>{`สร้างร้านด้วย ${APP_NAME}`}</div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Sarabun", data: regular, weight: 400, style: "normal" },
        { name: "Sarabun", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
