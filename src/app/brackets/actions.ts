"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { randomizeCourts, type RandomizerPlayer } from "@/lib/randomizer";
import { appUrl, sendSms } from "@/lib/sms";
import { formatEventTime, localInputToIso } from "@/lib/time";
import type { Bracket, Player } from "@/lib/types";

export type ActionState = { error?: string; ok?: string } | undefined;

type Supabase = Awaited<ReturnType<typeof createClient>>;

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

/** Confirm one player (player_id) or every pending player (all=1) and text each of them. */
export async function confirmPlayers(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("bracket_id") ?? "");
  try {
    const { supabase, bracket } = await managedBracket(id);
    let query = supabase.from("bracket_players").select("player_id, players(id, name, phone)").eq("bracket_id", id).eq("status", "pending");
    if (fd.get("all") !== "1") query = query.eq("player_id", String(fd.get("player_id") ?? ""));
    const { data: rows, error } = await query;
    if (error) return { error: error.message };
    if (!rows?.length) return { ok: "No pending players to confirm." };

    const playerIds = rows.map((r) => r.player_id);
    const { error: upErr } = await supabase
      .from("bracket_players")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("bracket_id", id)
      .in("player_id", playerIds);
    if (upErr) return { error: upErr.message };

    const players = rows.map((r) => r.players as unknown as Pick<Player, "id" | "name" | "phone">);
    const summary = await notify(
      supabase,
      bracket,
      "roster_confirmed",
      players.map((p) => ({
        player: p,
        body: `RacquetBracket: You're confirmed for ${bracket.name} — ${eventLine(bracket)}. Court assignments coming soon. ${appUrl(bracketPath(id))}`,
      })),
    );
    revalidatePath(bracketPath(id));
    return { ok: `Confirmed ${players.length} player${players.length === 1 ? "" : "s"}. ${summary}` };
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
    return { ok: `Shuffled into ${result.courts.length} court${result.courts.length === 1 ? "" : "s"} (${mode} mode). Review, then confirm to text players.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function confirmAssignments(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("bracket_id") ?? "");
  try {
    const { supabase, bracket } = await managedBracket(id);
    if (bracket.assignment_status !== "draft") return { error: "Run the randomizer first." };

    const [{ data: assigned }, { data: roster }] = await Promise.all([
      supabase.from("court_assignments").select("court_number, team, players(id, name, phone)").eq("bracket_id", id),
      supabase.from("bracket_players").select("players(id, name, phone)").eq("bracket_id", id).eq("status", "confirmed"),
    ]);
    type P = Pick<Player, "id" | "name" | "phone">;
    const slots = (assigned ?? []).map((a) => ({ court: a.court_number as number, team: a.team as number, player: a.players as unknown as P }));
    if (!slots.length) return { error: "No assignments to confirm." };

    const { error } = await supabase
      .from("brackets")
      .update({ assignment_status: "confirmed", assignments_confirmed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return { error: error.message };

    const link = appUrl(bracketPath(id));
    const names = (ps: P[]) => ps.map((p) => p.name).join(" & ");
    const messages = slots.map(({ court, team, player }) => {
      const onCourt = slots.filter((s) => s.court === court);
      const partners = onCourt.filter((s) => s.team === team && s.player.id !== player.id).map((s) => s.player);
      const opponents = onCourt.filter((s) => s.team !== team).map((s) => s.player);
      const who =
        bracket.format === "doubles"
          ? `Partner: ${names(partners)}. Opponents: ${names(opponents)}.`
          : `Opponent: ${names(opponents)}.`;
      return { player, body: `RacquetBracket: ${bracket.name} — ${eventLine(bracket)}. You're on COURT ${court}. ${who} ${link}` };
    });

    const assignedIds = new Set(slots.map((s) => s.player.id));
    for (const r of roster ?? []) {
      const p = r.players as unknown as P;
      if (!assignedIds.has(p.id)) {
        messages.push({ player: p, body: `RacquetBracket: Courts for ${bracket.name} are set — you're sitting out this round. ${link}` });
      }
    }

    const summary = await notify(supabase, bracket, "assignment_confirmed", messages);
    revalidatePath(bracketPath(id));
    return { ok: `Court assignments confirmed. ${summary}` };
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

// ---------------------------------------------------------------------------
// SMS
// ---------------------------------------------------------------------------

function eventLine(b: Bracket) {
  return [formatEventTime(b.event_at), b.location].filter(Boolean).join(" @ ");
}

async function notify(
  supabase: Supabase,
  bracket: Bracket,
  kind: "roster_confirmed" | "assignment_confirmed",
  messages: { player: Pick<Player, "id" | "phone">; body: string }[],
) {
  const results = await Promise.all(messages.map((m) => sendSms(m.player.phone, m.body)));
  await supabase.from("sms_log").insert(
    messages.map((m, i) => ({
      bracket_id: bracket.id,
      player_id: m.player.id,
      kind,
      to_phone: m.player.phone,
      body: m.body,
      status: results[i].status,
      provider_id: results[i].providerId ?? null,
      error: results[i].error ?? null,
    })),
  );
  const sent = results.filter((r) => r.status === "sent").length;
  const failed = results.filter((r) => r.status === "failed").length;
  const skipped = results.filter((r) => r.status === "skipped").length;
  if (skipped) return `Texts not sent: Twilio isn't configured (${skipped} logged).`;
  return failed ? `${sent} text${sent === 1 ? "" : "s"} sent, ${failed} failed — see the SMS log.` : `${sent} text${sent === 1 ? "" : "s"} sent.`;
}
