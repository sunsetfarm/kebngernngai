/**
 * ตรวจชนิดไฟล์จาก "ไบต์แรกของไฟล์" (magic bytes) ไม่เชื่อนามสกุลหรือ MIME ที่ browser ส่งมา
 */
export type SniffedType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf";

export function sniffFileType(bytes: Uint8Array): SniffedType | null {
  const startsWith = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

export const EXTENSION: Record<SniffedType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
