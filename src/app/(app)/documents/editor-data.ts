import "server-only";
import { createClient } from "@/lib/supabase/server";
import { listItemTemplates } from "@/lib/data/documents";

export async function loadEditorData() {
  const supabase = await createClient();
  const [{ data: customers }, templates] = await Promise.all([
    supabase.from("customers").select("id, name").order("name").limit(500),
    listItemTemplates(),
  ]);
  return { customers: (customers ?? []) as { id: string; name: string }[], templates };
}
