"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toE164 } from "@/lib/phone";
import { GENDERS, NTRP_LEVELS } from "@/lib/types";

export type FormState = { error?: string; ok?: string } | undefined;

function parsePlayer(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const phone = toE164(String(formData.get("phone") ?? ""));
  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;
  const gender = String(formData.get("gender") ?? "");
  const ntrp = Number(formData.get("ntrp"));
  if (!name) return { error: "Name is required." } as const;
  if (!phone) return { error: "Enter a valid mobile number (10-digit US or +country code)." } as const;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address, or leave it blank." } as const;
  if (!GENDERS.some((g) => g.value === gender)) return { error: "Choose a gender." } as const;
  if (!NTRP_LEVELS.includes(ntrp)) return { error: "Choose a rating." } as const;
  return { data: { name, phone, email, gender, ntrp } } as const;
}

function friendly(message: string) {
  return message.includes("players_phone_key") ? "A player with that phone number is already registered." : message;
}

export async function createPlayer(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = parsePlayer(formData);
  if ("error" in parsed) return { error: parsed.error };
  const supabase = await createClient();
  const { error } = await supabase.from("players").insert(parsed.data);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/players");
  return { ok: `${parsed.data.name} registered.` };
}

export async function updatePlayer(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const parsed = parsePlayer(formData);
  if ("error" in parsed) return { error: parsed.error };
  const supabase = await createClient();
  const { data, error } = await supabase.from("players").update(parsed.data).eq("id", id).select("id");
  if (error) return { error: friendly(error.message) };
  if (!data?.length) return { error: "Only the admin who registered this player (or the super admin) can edit them." };
  revalidatePath("/players");
  return { ok: "Saved." };
}

export async function deletePlayer(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("players").delete().eq("id", String(formData.get("id") ?? ""));
  revalidatePath("/players");
}
