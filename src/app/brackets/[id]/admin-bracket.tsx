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
  runRandomizer,
  unconfirmPlayer,
} from "@/app/brackets/actions";
import { ActionForm } from "@/components/action-form";
import { BracketForm } from "@/components/bracket-form";
import { CourtsGrid, groupCourts } from "@/components/courts-grid";
import { ConfirmButton } from "@/components/confirm-button";
import { AddPlayers } from "./add-players";

type RosterEntry = { status: RosterStatus; confirmed_at: string | null; players: Player };
type SmsRow = { id: string; kind: string; to_phone: string; body: string; status: string; error: string | null; created_at: string };

export async function AdminBracket({ bracket }: { bracket: Bracket }) {
  const supabase = await createClient();
  const [{ data: rosterData }, { data: courtData }, { data: allPlayers }, { data: smsData }] = await Promise.all([
    supabase.from("bracket_players").select("status, confirmed_at, players(*)").eq("bracket_id", bracket.id),
    supabase.rpc("get_bracket_courts", { bid: bracket.id }),
    supabase.from("players").select("*").order("name"),
    supabase.from("sms_log").select("id, kind, to_phone, body, status, error, created_at").eq("bracket_id", bracket.id).order("created_at", { ascending: false }).limit(30),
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
  const sms = (smsData ?? []) as SmsRow[];
  const fields = { bracket_id: bracket.id };

  return (
    <div className="space-y-8">
      {/* ---------------- Roster ---------------- */}
      <section className="neon-card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="heading-neon text-lg">
            Roster <span className="text-neon-cyan">{confirmed.length} confirmed</span>
            {pending.length > 0 && <span className="text-sunset"> · {pending.length} pending</span>}
          </h2>
          {pending.length > 0 && (
            <ActionForm
              action={confirmPlayers}
              fields={{ ...fields, all: "1" }}
              label={`Confirm all ${pending.length} & text`}
              pendingLabel="Texting…"
              className="btn btn-cyan"
              confirm={`Confirm ${pending.length} pending player(s) and text each of them?`}
            />
          )}
        </div>
        <p className="text-sm text-blush/70">
          Need {perCourt * bracket.num_courts} confirmed players to fill all {bracket.num_courts} {bracket.format} court{bracket.num_courts === 1 ? "" : "s"}.
        </p>

        {roster.length === 0 ? (
          <p className="text-blush/70">No players yet — add some below.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="font-display text-[0.65rem] uppercase tracking-widest text-neon-cyan">
                <tr>
                  <th className="py-2 pr-4">Player</th>
                  <th className="py-2 pr-4">NTRP</th>
                  <th className="py-2 pr-4">Mobile</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {roster.map(({ players: p, status }) => (
                  <tr key={p.id} className="border-t border-hot-pink/20 align-middle">
                    <td className="py-2 pr-4 font-semibold">{p.name}</td>
                    <td className="py-2 pr-4"><span className="chip text-hot-pink">{Number(p.ntrp).toFixed(1)}</span></td>
                    <td className="py-2 pr-4 tabular-nums text-blush/80">{formatPhone(p.phone)}</td>
                    <td className="py-2 pr-4">
                      <span className={`chip ${status === "confirmed" ? "text-neon-cyan" : "text-sunset"}`}>{status}</span>
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap justify-end gap-2">
                        {status === "pending" ? (
                          <ActionForm action={confirmPlayers} fields={{ ...fields, player_id: p.id }} label="Confirm & text" pendingLabel="Texting…" className="btn btn-cyan !px-3 !py-1" />
                        ) : (
                          <form action={unconfirmPlayer}>
                            <input type="hidden" name="bracket_id" value={bracket.id} />
                            <input type="hidden" name="player_id" value={p.id} />
                            <button className="btn btn-ghost !px-3 !py-1">Unconfirm</button>
                          </form>
                        )}
                        <form action={removePlayer}>
                          <input type="hidden" name="bracket_id" value={bracket.id} />
                          <input type="hidden" name="player_id" value={p.id} />
                          <ConfirmButton className="btn btn-danger !px-3 !py-1" message={`Remove ${p.name} from this bracket?`}>Remove</ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <details className="rounded-lg border border-neon-blue/40 p-4">
          <summary className="cursor-pointer font-display text-xs uppercase tracking-widest text-neon-cyan">Add players from registry</summary>
          <div className="pt-4">
            <AddPlayers bracketId={bracket.id} available={available} />
          </div>
        </details>
      </section>

      {/* ---------------- Courts ---------------- */}
      <section className="neon-card space-y-5 p-6">
        <h2 className="heading-neon text-lg">Court assignments</h2>

        {bracket.assignment_status !== "confirmed" && (
          <ActionForm
            action={runRandomizer}
            fields={fields}
            label={bracket.assignment_status === "draft" ? "Re-shuffle" : "Randomize courts"}
            pendingLabel="Shuffling…"
            confirm={bracket.assignment_status === "draft" ? "Replace the current draft with a new shuffle?" : undefined}
          >
            <fieldset className="flex flex-wrap gap-2" aria-label="Randomizer mode">
              <ModeOption value="random" title="Random" hint="Anyone with anyone" defaultChecked={bracket.mode === "random"} />
              <ModeOption value="combo" title="Combo" hint="Pairs mix NTRP levels" defaultChecked={bracket.mode === "combo"} />
            </fieldset>
          </ActionForm>
        )}
        <p className="text-xs text-blush/60">
          Combo mode: every {bracket.format === "doubles" ? "partnership" : "singles match"} pairs two different NTRP levels — a 3.0 can pair with a 3.5,
          but two 3.5s can&apos;t. Only confirmed players are placed.
        </p>

        {bracket.randomizer_warnings.length > 0 && courts.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-sunset/50 bg-sunset/10 p-3 text-sm text-sunset">
            {bracket.randomizer_warnings.map((w) => <li key={w}>⚠ {w}</li>)}
          </ul>
        )}

        {courts.length > 0 ? (
          <>
            <CourtsGrid courts={courts} draft={bracket.assignment_status === "draft"} />
            {sittingOut.length > 0 && (
              <p className="text-sm text-blush/80">
                <span className="font-display text-xs uppercase tracking-widest text-sunset">Sitting out: </span>
                {sittingOut.map((r) => r.players.name).join(", ")}
              </p>
            )}
            {bracket.assignment_status === "draft" ? (
              <ActionForm
                action={confirmAssignments}
                fields={fields}
                label="Confirm courts & text players"
                pendingLabel="Texting…"
                className="btn btn-cyan"
                confirm="Lock in these courts and text every confirmed player?"
              />
            ) : (
              <form action={reopenAssignments} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="bracket_id" value={bracket.id} />
                <span className="text-sm text-neon-cyan">Courts confirmed and texted.</span>
                <button className="btn btn-ghost">Reopen to re-shuffle</button>
              </form>
            )}
          </>
        ) : (
          <p className="text-blush/70">No courts yet. Confirm players, pick a mode, and randomize.</p>
        )}
      </section>

      {/* ---------------- SMS log ---------------- */}
      <section className="neon-card space-y-3 p-6">
        <h2 className="heading-neon text-lg">Text messages</h2>
        {sms.length === 0 ? (
          <p className="text-sm text-blush/70">No texts sent yet.</p>
        ) : (
          <ul className="max-h-80 space-y-2 overflow-y-auto pr-1 text-sm">
            {sms.map((m) => (
              <li key={m.id} className="rounded-lg border border-neon-blue/30 p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className={`chip ${m.status === "sent" ? "text-neon-cyan" : m.status === "failed" ? "text-red-300" : "text-sunset"}`}>{m.status}</span>
                  <span className="text-blush/60">{m.kind === "roster_confirmed" ? "Roster" : "Courts"} → {formatPhone(m.to_phone)}</span>
                  <span className="ml-auto text-blush/40">{new Date(m.created_at).toLocaleString()}</span>
                </div>
                <p className="text-blush/90">{m.body}</p>
                {m.error && <p className="mt-1 text-xs text-red-300">{m.error}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- Settings ---------------- */}
      <section className="neon-card space-y-5 p-6">
        <h2 className="heading-neon text-lg">Bracket settings</h2>
        <BracketForm bracket={bracket} eventInput={isoToLocalInput(bracket.event_at)} />
        <form action={deleteBracket} className="border-t border-hot-pink/20 pt-4">
          <input type="hidden" name="id" value={bracket.id} />
          <ConfirmButton className="btn btn-danger" message={`Delete "${bracket.name}"? This removes its roster, courts, and text history.`}>Delete bracket</ConfirmButton>
        </form>
      </section>
    </div>
  );
}

function ModeOption({ value, title, hint, defaultChecked }: { value: string; title: string; hint: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neon-blue/50 px-3 py-2 has-[:checked]:border-neon-pink has-[:checked]:bg-neon-pink/15">
      <input type="radio" name="mode" value={value} defaultChecked={defaultChecked} className="accent-neon-pink" />
      <span>
        <span className="block font-display text-xs uppercase tracking-widest text-white">{title}</span>
        <span className="block text-xs text-blush/70">{hint}</span>
      </span>
    </label>
  );
}
