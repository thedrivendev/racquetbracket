"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function setRole(fd: FormData) {
  const me = await requireSuperAdmin();
  const id = String(fd.get("id") ?? "");
  const role = String(fd.get("role") ?? "");
  if (!["player", "admin", "super_admin"].includes(role)) return;
  if (id === me.id && role !== "super_admin") return; // don't lock yourself out
  const supabase = await createClient();
  await supabase.from("profiles").update({ role }).eq("id", id);
  revalidatePath("/admin/users");
}
