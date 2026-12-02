import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Data Access Layer สำหรับผู้ใช้และธุรกิจ
 * ทุกหน้า/Server Action ที่ต้อง login ให้เรียกผ่านที่นี่ (ห้ามพึ่ง proxy อย่างเดียว)
 */

export interface CurrentUser {
  id: string;
  email: string | null;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export interface Business {
  id: string;
  name: string;
  kind: "seller" | "freelancer";
  promptpay_id: string | null;
  promptpay_type: "phone" | "national_id" | null;
  address: string | null;
  tax_id: string | null;
  logo_path: string | null;
  onboarded_at: string | null;
}

export async function getMyBusiness(): Promise<Business | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select("id, name, kind, promptpay_id, promptpay_type, address, tax_id, logo_path, onboarded_at")
    .maybeSingle();
  return (data as Business | null) ?? null;
}

/** สำหรับหน้าภายในแอป: ต้อง login และทำ onboarding เสร็จแล้ว */
export async function requireOnboardedBusiness(): Promise<{ user: CurrentUser; business: Business }> {
  const user = await requireUser();
  const business = await getMyBusiness();
  if (!business?.onboarded_at) redirect("/onboarding");
  return { user, business };
}
