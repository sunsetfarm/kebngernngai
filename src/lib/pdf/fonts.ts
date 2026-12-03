import path from "node:path";
import { Font } from "@react-pdf/renderer";

/**
 * ฟอนต์ไทย Sarabun (SIL Open Font License, ดู fonts/OFL.txt)
 * ฝังทั้งไฟล์ใน PDF เพื่อให้สระ/วรรณยุกต์วางตำแหน่งถูก (ใช้ตาราง GPOS/GSUB ของฟอนต์)
 */
const FONT_DIR = path.join(process.cwd(), "src/lib/pdf/fonts");
export const PDF_FONT = "Sarabun";

const THAI = /[฀-๿]/;
const segmenter = new Intl.Segmenter("th", { granularity: "word" });

let registered = false;

export function registerPdfFonts() {
  if (registered) return;
  Font.register({
    family: PDF_FONT,
    fonts: [
      { src: path.join(FONT_DIR, "Sarabun-Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONT_DIR, "Sarabun-Bold.ttf"), fontWeight: 700 },
    ],
  });
  // ภาษาไทยไม่มีช่องว่างระหว่างคำ: ตัดคำด้วย Intl.Segmenter และไม่เติมขีด (-) ตอนขึ้นบรรทัดใหม่
  Font.registerHyphenationCallback((word) => {
    if (!THAI.test(word)) return [word];
    return Array.from(segmenter.segment(word), (s) => ({ string: s.segment, hyphen: null }));
  });
  registered = true;
}
