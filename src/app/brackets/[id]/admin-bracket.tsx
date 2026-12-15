import { createClient } from "@/lib/supabase/server";
import { formatPhone } from "@/lib/phone";
import { isoToLocalInput } from "@/lib/time";
import type { Bracket, Player, RosterStatus } from "@/lib/types";
import {
  confirmAssignments,
  confirmPlayers,
  deleteBracket,
  removePlayer,
  reopenAssignments,
  unassignCourts,
  runRandomizer,
  unconfirmPlayer,
} from "@/app/brackets/actions";
import { ActionForm } from "@/components/action-form";
import { BracketForm } from "@/components/bracket-form";
import { CourtsGrid, groupCourts } from "@/components/courts-grid";
import { ConfirmButton } from "@/components/confirm-button";
import { AddPlayers } from "./add-players";

type RosterEntry = { status: RosterStatus; confirmed_at: string | null; players: Player };

const MODE_LABELS = {
  random: { title: "Random", hint: "anyone with anyone" },
  combo: { title: "Combo", hint: "pairs mix rating levels" },
  mixed: { title: "Mixed", hint: "female and male pairs" },
} as const;

export async function AdminBracket({ bracket }: { bracket: Bracket }) {
  const supabase = await createClient();
  const [{ data: rosterData }, { data: courtData }, { data: allPlayers }] = await Promise.all([
    supabase.from("bracket_players").select("status, confirmed_at, players(*)").eq("bracket_id", bracket.id),
    supabase.rpc("get_bracket_courts", { bid: bracket.id }),
    supabase.from("players").select("*").order("name"),
  ]);

  const roster = ((rosterData ?? []) as unknown as RosterEntry[]).sort((a, b) => a.players.name.localeCompare(b.players.name));
  const confirmed = roster.filter((r) => r.status === "confirmed");
  const pending = roster.filter((r) => r.status === "pending");
  const onRoster = new Set(roster.map((r) => r.players.id));
  const available = ((allPlayers ?? []) as Player[]).filter((p) => !onRoster.has(p.id));
  const courts = groupCourts((courtData ?? []) as never[]);
  const assignedIds = new Set(courts.flatMap((c) => [...c.team1, ...c.team2]).map((p) => p.id));
  const sittingOut = confirmed.filter((r) => !assignedIds.has(r.players.id));
  const perCourt = bracket.format === "singles" ? 2 : 4;
  const fields = { bracket_id: bracket.id };
  const totalSpots = perCourt * bracket.num_courts;
  const playersNeeded = Math.max(0, totalSpots - confirmed.length);
  const courtsLabel = `${bracket.num_courts} ${bracket.format} court${bracket.num_courts === 1 ? "" : "s"}`;

  // The court shortfall is worked out from the bracket as it is now, not taken from the
  // saved randomizer warnings, which go stale when courts, format or the roster change.
  const fillableCourts = Math.min(bracket.num_courts, Math.floor(confirmed.length / perCourt));
  const warnings = [
    ...(fillableCourts < bracket.num_courts
      ? [
          (fillableCourts === 0
            ? `Need at least ${perCourt} confirmed players for one ${bracket.format} court.`
            : `Only enough confirmed players to fill ${fillableCourts} of ${bracket.num_courts} courts.`) +
            ` Add ${playersNeeded} player${playersNeeded === 1 ? "" : "s"} to fill bracket.`,
        ]
      : []),
    // Other saved warnings (forced pairs, sit-outs) describe the current draft, so show them only alongside it.
    ...(courts.length > 0
      ? bracket.randomizer_warnings.filter((w) => !w.startsWith("Only enough confirmed players") && !w.startsWith("Need at least"))
      : []),
  ];

  return (
    <div className="space-y-8">
      {/* ---------------- Roster ---------------- */}
      <section className="neon-card space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="heading-neon text-lg">Roster</h2>
            <p className="flex items-center gap-2 font-display text-sm uppercase tracking-widest text-neon-cyan">
              <span aria-hidden="true" className="inline-flex"><StatusPill status="confirmed" compact /></span>
              {confirmed.length} confirmed
            </p>
            {pending.length > 0 && (
              <p className="flex items-center gap-2 font-display text-sm uppercase tracking-widest text-sunset">
                <span aria-hidden="true" className="inline-flex"><StatusPill status="pending" compact /></span>
                {pending.length} pending
              </p>
            )}
          </div>
          {pending.length > 0 && (
            <ActionForm
              action={confirmPlayers}
              fields={{ ...fields, all: "1" }}
              label={`Confirm all ${pending.length}`}
              pendingLabel="Saving…"
              className="btn btn-cyan"
              confirm={{ title: "Confirm players?", message: `Confirm ${pending.length} pending player${pending.length === 1 ? "" : "s"}?`, confirmLabel: "Confirm all" }}
            />
          )}
        </div>
        <p className="text-sm text-blush/70">
          {playersNeeded > 0 ? (
            <>
              Need <span className="font-semibold text-sunset">{playersNeeded} more</span> confirmed player{playersNeeded === 1 ? "" : "s"} to fill
              all {courtsLabel} ({totalSpots} total).
              {pending.length > 0 && ` ${pending.length} pending.`}
            </>
          ) : (
            <>
              <span className="font-semibold text-neon-cyan">All {courtsLabel} can be filled.</span>
              {confirmed.length > totalSpots && ` ${confirmed.length - totalSpots} will sit out.`}
            </>
          )}
        </p>

        {roster.length === 0 ? (
          <p className="text-blush/70">No players yet — add some below.</p>
        ) : (
          <>
            {/* Mobile: stacked cards so every action stays on screen */}
            <ul className="divide-y divide-hot-pink/20 md:hidden">
              {roster.map(({ players: p, status }) => (
                <li key={p.id} className="space-y-2 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                    <span className="chip chip-body shrink-0 text-hot-pink">{Number(p.ntrp).toFixed(1)}</span>
                    <StatusPill status={status} compact />
                  </div>
                  <div className="whitespace-nowrap text-sm tabular-nums text-blush/80">{formatPhone(p.phone)}</div>
                  <RosterActions bracketId={bracket.id} fields={fields} player={p} status={status} stacked />
                </li>
              ))}
            </ul>

            {/* Tablet and up: table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="font-display text-[0.65rem] uppercase tracking-widest text-neon-cyan">
                  <tr>
                    <th className="py-2 pr-4">Player</th>
                    <th className="py-2 pr-4">Rating</th>
                    <th className="py-2 pr-4">Mobile</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="w-px whitespace-nowrap py-2 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map(({ players: p, status }) => (
                    <tr key={p.id} className="border-t border-hot-pink/20 align-middle">
                      <td className="py-2 pr-4 font-semibold">{p.name}</td>
                      <td className="py-2 pr-4"><span className="chip chip-body text-hot-pink">{Number(p.ntrp).toFixed(1)}</span></td>
                      <td className="py-2 pr-4 tabular-nums text-blush/80">{formatPhone(p.phone)}</td>
                      <td className="py-2 pr-4"><StatusPill status={status} /></td>
                      <td className="w-px whitespace-nowrap py-2">
                        <RosterActions bracketId={bracket.id} fields={fields} player={p} status={status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <details className="rounded-lg border border-neon-blue/40 p-4">
          <summary className="cursor-pointer font-display text-xs uppercase tracking-widest text-neon-cyan">Add players</summary>
          <div className="pt-4">
            <AddPlayers bracketId={bracket.id} available={available} />
          </div>
        </details>
      </section>

      {/* ---------------- Courts ---------------- */}
      <section className="neon-card space-y-5 p-4 sm:p-6">
        <h2 className="heading-neon text-lg">Court assignments</h2>

        {bracket.assignment_status !== "confirmed" && (
          <ActionForm
            action={runRandomizer}
            fields={fields}
            label="Assign courts"
            pendingLabel="Shuffling…"
            confirm={bracket.assignment_status === "draft" ? { title: "Assign new courts?", message: "Replace the current draft with a new shuffle?", confirmLabel: "Assign courts" } : undefined}
          />
        )}
        <p className="text-xs text-blush/60">
          <span className="font-display uppercase tracking-widest text-neon-cyan">{MODE_LABELS[bracket.mode].title} mode</span>
          {" · "}
          {MODE_LABELS[bracket.mode].hint}. Change it in Bracket settings. Only confirmed players are placed.
        </p>

        {warnings.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-sunset/50 bg-sunset/10 p-3 text-sm text-sunset">
            {warnings.map((w) => <li key={w}>⚠ {w}</li>)}
          </ul>
        )}

        {courts.length === 0 && <p className="text-blush/70">No courts yet. Confirm players, then assign courts.</p>}
        <CourtsGrid
          courts={courts}
          totalCourts={bracket.num_courts}
          format={bracket.format}
          labels={bracket.court_labels}
          draft={bracket.assignment_status === "draft"}
        />

        {courts.length > 0 && (
          <>
            {sittingOut.length > 0 && (
              <p className="text-sm text-blush/80">
                <span className="font-display text-xs uppercase tracking-widest text-sunset">Sitting out: </span>
                {sittingOut.map((r) => r.players.name).join(", ")}
              </p>
            )}
            <div className="flex flex-wrap items-start gap-3">
              {bracket.assignment_status === "draft" ? (
                <ActionForm
                  action={confirmAssignments}
                  fields={fields}
                  label="Confirm courts"
                  pendingLabel="Saving…"
                  className="btn btn-cyan"
                  confirm={{ title: "Confirm courts?", message: "Lock in these courts and show them to players?", confirmLabel: "Confirm courts" }}
                />
              ) : (
                <form action={reopenAssignments} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="bracket_id" value={bracket.id} />
                  <span className="text-sm text-neon-cyan">Courts confirmed and visible to players.</span>
                  <button className="btn btn-ghost">Reopen to re-shuffle</button>
                </form>
              )}
              <ActionForm
                action={unassignCourts}
                fields={fields}
                label="Unassign courts"
                pendingLabel="Clearing…"
                className="btn btn-danger"
                confirm={{
                  title: "Unassign courts?",
                  message:
                    bracket.assignment_status === "confirmed"
                      ? "Clear every court assignment? Players will no longer see their courts."
                      : "Clear every court assignment? All courts will be empty.",
                  confirmLabel: "Unassign",
                  tone: "danger",
                }}
              />
            </div>
          </>
        )}
      </section>

      {/* ---------------- Settings ---------------- */}
      <section className="neon-card space-y-5 p-4 sm:p-6">
        <h2 className="heading-neon text-lg">Bracket settings</h2>
        <BracketForm bracket={bracket} eventInput={isoToLocalInput(bracket.event_at)} />
        <form action={deleteBracket} className="border-t border-hot-pink/20 pt-4">
          <input type="hidden" name="id" value={bracket.id} />
          <ConfirmButton className="btn btn-danger" title="Delete bracket?" message={`Delete "${bracket.name}"? This removes its roster and courts.`} confirmLabel="Delete">Delete bracket</ConfirmButton>
        </form>
      </section>
    </div>
  );
}


function StatusPill({ status, compact = false }: { status: RosterStatus; compact?: boolean }) {
  const confirmed = status === "confirmed";
  const color = confirmed ? "text-neon-cyan" : "text-sunset";
  if (compact) {
    return (
      <span className={`chip chip-body shrink-0 !px-2 ${color}`} title={status} aria-label={status}>
        <span aria-hidden="true">{confirmed ? "✓" : "?"}</span>
      </span>
    );
  }
  return <span className={`chip chip-body shrink-0 ${color}`}>{status}</span>;
}

function RosterActions({
  bracketId,
  fields,
  player,
  status,
  stacked = false,
}: {
  bracketId: string;
  fields: Record<string, string>;
  player: Pick<Player, "id" | "name">;
  status: RosterStatus;
  /** Mobile: buttons split the full row width evenly. */
  stacked?: boolean;
}) {
  const btn = stacked ? "w-full" : "";
  return (
    <div className={stacked ? "grid grid-cols-2 gap-2" : "flex gap-2"}>
      {status === "pending" ? (
        <ActionForm action={confirmPlayers} fields={{ ...fields, player_id: player.id }} label="Confirm" pendingLabel="Saving…" className={`btn btn-cyan !px-3 !py-1 ${btn}`} />
      ) : (
        <form action={unconfirmPlayer}>
          <input type="hidden" name="bracket_id" value={bracketId} />
          <input type="hidden" name="player_id" value={player.id} />
          <button className={`btn btn-ghost !px-3 !py-1 ${btn}`}>Unconfirm</button>
        </form>
      )}
      <form action={removePlayer}>
        <input type="hidden" name="bracket_id" value={bracketId} />
        <input type="hidden" name="player_id" value={player.id} />
        <ConfirmButton className={`btn btn-danger !px-3 !py-1 ${btn}`} title="Remove player?" message={`Remove ${player.name} from this bracket?`} confirmLabel="Remove">Remove</ConfirmButton>
      </form>
    </div>
  );
}
