import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { APP_NAME, APP_TAGLINE } from "@/config/app";

export const alt = `${APP_NAME}: ${APP_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const dir = path.join(process.cwd(), "src/lib/pdf/fonts");
  const [regular, bold] = await Promise.all([
    readFile(path.join(dir, "Sarabun-Regular.ttf")),
    readFile(path.join(dir, "Sarabun-Bold.ttf")),
  ]);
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
          background: "#1e3a8a",
          color: "#ffffff",
          fontFamily: "Sarabun",
        }}
      >
        <div style={{ fontSize: 40, opacity: 0.85 }}>{APP_NAME}</div>
        <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.3, marginTop: 16 }}>รู้ทันทีว่าใครยังไม่จ่ายเงินคุณ</div>
        <div style={{ fontSize: 36, marginTop: 24, opacity: 0.9 }}>ใบแจ้งหนี้ + QR พร้อมเพย์ ส่งลิงก์ทาง LINE ใช้บนมือถือ</div>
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
