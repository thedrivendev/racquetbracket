"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { randomizeCourts, type RandomizerPlayer } from "@/lib/randomizer";
import { localInputToIso } from "@/lib/time";
import type { Bracket } from "@/lib/types";

export type ActionState = { error?: string; ok?: string } | undefined;


/** Load a bracket and make sure the caller is its creator or the super admin. */
async function managedBracket(bracketId: string) {
  const profile = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from("brackets").select("*").eq("id", bracketId).single();
  const bracket = data as Bracket | null;
  if (!bracket || (profile.role !== "super_admin" && bracket.created_by !== profile.id)) {
    throw new Error("Only the bracket creator or the super admin can do that.");
  }
  return { supabase, bracket, profile };
}

function parseBracket(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  const format = String(fd.get("format") ?? "");
  const numCourts = Number(fd.get("num_courts"));
  if (!name) return { error: "Give the bracket a name." } as const;
  if (format !== "singles" && format !== "doubles") return { error: "Choose singles or doubles." } as const;
  if (!Number.isInteger(numCourts) || numCourts < 1 || numCourts > 50) return { error: "Courts must be between 1 and 50." } as const;
  return {
    data: {
      name,
      format,
      num_courts: numCourts,
      event_at: localInputToIso(String(fd.get("event_at") ?? "")),
      location: String(fd.get("location") ?? "").trim() || null,
      notes: String(fd.get("notes") ?? "").trim() || null,
    },
  } as const;
}

const bracketPath = (id: string) => `/brackets/${id}`;

// ---------------------------------------------------------------------------
// Bracket CRUD
// ---------------------------------------------------------------------------

export async function createBracket(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseBracket(fd);
  if ("error" in parsed) return { error: parsed.error };
  const supabase = await createClient();
  const { data, error } = await supabase.from("brackets").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/dashboard");
  redirect(bracketPath(data.id));
}

export async function updateBracket(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("id") ?? "");
  try {
    const { supabase, bracket } = await managedBracket(id);
    const parsed = parseBracket(fd);
    if ("error" in parsed) return { error: parsed.error };
    const formatChanged = parsed.data.format !== bracket.format || parsed.data.num_courts !== bracket.num_courts;
    const { error } = await supabase.from("brackets").update(parsed.data).eq("id", id);
    if (error) return { error: error.message };
    revalidatePath(bracketPath(id));
    return { ok: formatChanged && bracket.assignment_status !== "none" ? "Saved. Format or courts changed — re-run the randomizer." : "Saved." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteBracket(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const { supabase } = await managedBracket(id);
  await supabase.from("brackets").delete().eq("id", id);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------

export async function addPlayers(fd: FormData) {
  const id = String(fd.get("bracket_id") ?? "");
  const { supabase } = await managedBracket(id);
  const ids = fd.getAll("player_id").map(String).filter(Boolean);
  if (ids.length) {
    await supabase
      .from("bracket_players")
      .upsert(ids.map((player_id) => ({ bracket_id: id, player_id })), { onConflict: "bracket_id,player_id", ignoreDuplicates: true });
  }
  revalidatePath(bracketPath(id));
}

export async function removePlayer(fd: FormData) {
  const id = String(fd.get("bracket_id") ?? "");
  const playerId = String(fd.get("player_id") ?? "");
  const { supabase } = await managedBracket(id);
  await supabase.from("court_assignments").delete().eq("bracket_id", id).eq("player_id", playerId);
  await supabase.from("bracket_players").delete().eq("bracket_id", id).eq("player_id", playerId);
  revalidatePath(bracketPath(id));
}

export async function unconfirmPlayer(fd: FormData) {
  const id = String(fd.get("bracket_id") ?? "");
  const playerId = String(fd.get("player_id") ?? "");
  const { supabase } = await managedBracket(id);
  await supabase.from("court_assignments").delete().eq("bracket_id", id).eq("player_id", playerId);
  await supabase.from("bracket_players").update({ status: "pending", confirmed_at: null }).eq("bracket_id", id).eq("player_id", playerId);
  revalidatePath(bracketPath(id));
}

/** Confirm one player (player_id) or every pending player (all=1). */
export async function confirmPlayers(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("bracket_id") ?? "");
  try {
    const { supabase } = await managedBracket(id);
    let query = supabase
      .from("bracket_players")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("bracket_id", id)
      .eq("status", "pending");
    if (fd.get("all") !== "1") query = query.eq("player_id", String(fd.get("player_id") ?? ""));
    const { data, error } = await query.select("player_id");
    if (error) return { error: error.message };
    if (!data?.length) return { ok: "No pending players to confirm." };
    revalidatePath(bracketPath(id));
    return { ok: `Confirmed ${data.length} player${data.length === 1 ? "" : "s"}.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

// ---------------------------------------------------------------------------
// Court assignments
// ---------------------------------------------------------------------------

export async function runRandomizer(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("bracket_id") ?? "");
  const mode = fd.get("mode") === "combo" ? "combo" : "random";
  try {
    const { supabase, bracket } = await managedBracket(id);
    const { data: rows, error } = await supabase
      .from("bracket_players")
      .select("players(id, name, ntrp)")
      .eq("bracket_id", id)
      .eq("status", "confirmed");
    if (error) return { error: error.message };

    const players = (rows ?? []).map((r) => {
      const p = r.players as unknown as RandomizerPlayer;
      return { ...p, ntrp: Number(p.ntrp) };
    });
    const result = randomizeCourts(players, { format: bracket.format, courts: bracket.num_courts, mode });
    if (result.courts.length === 0) return { error: result.warnings[0] };

    const payload = result.courts.flatMap((c) => [
      ...c.team1.map((p) => ({ court_number: c.court, team: 1, player_id: p.id })),
      ...c.team2.map((p) => ({ court_number: c.court, team: 2, player_id: p.id })),
    ]);
    const { error: saveErr } = await supabase.rpc("save_assignments", {
      bid: id,
      payload,
      warnings: result.warnings,
      used_mode: mode,
    });
    if (saveErr) return { error: saveErr.message };
    revalidatePath(bracketPath(id));
    return { ok: `Shuffled into ${result.courts.length} court${result.courts.length === 1 ? "" : "s"} (${mode} mode). Review, then confirm to post them to players.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function confirmAssignments(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("bracket_id") ?? "");
  try {
    const { supabase, bracket } = await managedBracket(id);
    if (bracket.assignment_status !== "draft") return { error: "Run the randomizer first." };
    const { count } = await supabase.from("court_assignments").select("id", { count: "exact", head: true }).eq("bracket_id", id);
    if (!count) return { error: "No assignments to confirm." };

    const { error } = await supabase
      .from("brackets")
      .update({ assignment_status: "confirmed", assignments_confirmed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return { error: error.message };
    revalidatePath(bracketPath(id));
    return { ok: "Court assignments confirmed. Players can now see their courts." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function reopenAssignments(fd: FormData) {
  const id = String(fd.get("bracket_id") ?? "");
  const { supabase } = await managedBracket(id);
  await supabase.from("brackets").update({ assignment_status: "draft", assignments_confirmed_at: null }).eq("id", id);
  revalidatePath(bracketPath(id));
}
