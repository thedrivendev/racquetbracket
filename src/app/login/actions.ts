"use server";

import { createClient } from "@/lib/supabase/server";
import { toE164 } from "@/lib/phone";
import type { Gender } from "@/lib/types";

export type LookupPlayer = { team: 1 | 2; name: string; ntrp: number; gender: Gender | null; is_me: boolean };
export type LookupBracket = {
  name: string;
  event_at: string | null;
  location: string | null;
  notes: string | null;
  format: "singles" | "doubles";
  roster_status: "pending" | "confirmed";
  posted: boolean;
  court: number | null;
  /** Present once migration 20261216000300 has run. */
  court_label?: string | null;
  players: LookupPlayer[] | null;
};
export type LookupResult = { player: string; brackets: LookupBracket[] };
export type LookupState = { error?: string; result?: LookupResult } | undefined;

/** Find a player's upcoming courts by phone number. No sign-in: see migration 20261216000200. */
export async function lookupCourts(_: LookupState, fd: FormData): Promise<LookupState> {
  const raw = String(fd.get("phone") ?? "").trim();
  if (!/^\d{3}-\d{3}-\d{4}$/.test(raw)) return { error: "Enter your mobile number as 111-111-1111." };
  const phone = toE164(raw);
  if (!phone) return { error: "Enter your mobile number as 111-111-1111." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("lookup_player_courts", { p_phone: phone });
  if (error) return { error: "Court lookup isn't available right now. Please try again later." };
  if (!data) return { error: "No player is registered with that number. Ask your bracket admin to add you." };
  return { result: data as LookupResult };
}
