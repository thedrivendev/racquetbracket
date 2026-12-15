"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toE164 } from "@/lib/phone";

export type AccountState = { error?: string; ok?: string } | undefined;

export async function updateAccount(_: AccountState, fd: FormData): Promise<AccountState> {
  const profile = await requireUser();
  const fullName = String(fd.get("full_name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const phoneRaw = String(fd.get("phone") ?? "").trim();

  if (!fullName) return { error: "Name is required." };
  if (fullName.length > 80) return { error: "Name must be 80 characters or fewer." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address." };
  let phone: string | null = null;
  if (phoneRaw) {
    if (!/^\d{3}-\d{3}-\d{4}$/.test(phoneRaw)) return { error: "Enter the phone number as 111-111-1111, or leave it blank." };
    phone = toE164(phoneRaw);
    if (!phone) return { error: "Enter a valid phone number." };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) return { error: "Your session has expired. Sign in again." };

  const { error: profileError } = await supabase.from("profiles").update({ full_name: fullName, phone }).eq("id", profile.id);
  if (profileError) return { error: profileError.message };

  let emailNote = "";
  if (email !== (user.email ?? "").toLowerCase()) {
    const h = await headers();
    const origin = h.get("origin") ?? `https://${h.get("host")}`;
    const { error: emailError } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${origin}/auth/callback?next=/account` },
    );
    if (emailError) {
      revalidatePath("/", "layout");
      return { error: `Name and phone saved, but the email change failed: ${emailError.message}` };
    }
    emailNote = ` To finish changing your email to ${email}, open the confirmation link we sent. Until then, keep signing in with ${user.email}.`;
  }

  revalidatePath("/", "layout");
  return { ok: `Saved.${emailNote}` };
}

export async function changePassword(_: AccountState, fd: FormData): Promise<AccountState> {
  await requireUser();
  const current = String(fd.get("current_password") ?? "");
  const next = String(fd.get("new_password") ?? "");
  const confirm = String(fd.get("confirm_password") ?? "");

  if (!current) return { error: "Enter your current password." };
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "New passwords don't match." };
  if (next === current) return { error: "Choose a password different from your current one." };

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const email = authData.user?.email;
  if (!email) return { error: "Your account has no email address, so its password can't be changed here." };

  // Check the current password before changing it.
  const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: current });
  if (checkError) return { error: "Current password is incorrect." };

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: error.message };
  return { ok: "Password updated." };
}
