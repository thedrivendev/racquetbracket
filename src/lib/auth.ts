import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** The signed-in user's verified id and profile, deduplicated per request. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, phone, full_name, role")
    .eq("id", userId)
    .single();
  return (profile as Profile) ?? null;
});

export async function requireUser(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

export const isAdminRole = (p: Profile | null) => p?.role === "admin" || p?.role === "super_admin";

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireUser();
  if (!isAdminRole(profile)) redirect("/dashboard");
  return profile;
}

export async function requireSuperAdmin(): Promise<Profile> {
  const profile = await requireUser();
  if (profile.role !== "super_admin") redirect("/dashboard");
  return profile;
}
