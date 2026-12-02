import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sniffFileType } from "@/lib/file-sniff";

/** โหลดโลโก้จาก storage ให้อยู่ในรูปที่ react-pdf ใช้ได้ (รองรับ PNG/JPG) */
export async function loadLogo(
  supabase: SupabaseClient,
  path: string | null,
): Promise<{ data: Buffer; format: "png" | "jpg" } | null> {
  if (!path) return null;
  const { data: blob } = await supabase.storage.from("logos").download(path);
  if (!blob) return null;
  const bytes = Buffer.from(await blob.arrayBuffer());
  const type = sniffFileType(bytes);
  if (type === "image/png") return { data: bytes, format: "png" };
  if (type === "image/jpeg") return { data: bytes, format: "jpg" };
  return null;
}
