import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatEventTime } from "@/lib/time";
import type { Bracket, CourtRow, RosterRow } from "@/lib/types";
import { StatusChip } from "@/components/status-chip";
import { CourtsGrid, groupCourts } from "@/components/courts-grid";
import { courtName } from "@/lib/courts";
import { AdminBracket } from "./admin-bracket";

export default async function BracketPage({ params }: PageProps<"/brackets/[id]">) {
  const { id } = await params;
  const profile = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from("brackets").select("*").eq("id", id).maybeSingle();
  const bracket = data as Bracket | null;
  if (!bracket) notFound();

  const canManage = profile.role === "super_admin" || bracket.created_by === profile.id;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="heading-neon text-2xl sm:text-3xl">{bracket.name}</h1>
          <StatusChip status={bracket.assignment_status} />
        </div>
        <p className="text-neon-cyan">
          {formatEventTime(bracket.event_at)}
          {bracket.location && <span className="text-blush/80"> · {bracket.location}</span>}
        </p>
        <p className="text-xs uppercase tracking-widest text-blush/60">
          {bracket.format} · {bracket.num_courts} court{bracket.num_courts === 1 ? "" : "s"}
        </p>
        {bracket.notes && <p className="max-w-2xl whitespace-pre-line text-blush/80">{bracket.notes}</p>}
      </header>

      {canManage ? <AdminBracket bracket={bracket} /> : <PlayerBracket bracket={bracket} />}
    </div>
  );
}

async function PlayerBracket({ bracket }: { bracket: Bracket }) {
  const supabase = await createClient();
  const [{ data: courts }, { data: roster }] = await Promise.all([
    supabase.rpc("get_bracket_courts", { bid: bracket.id }),
    supabase.rpc("get_bracket_roster", { bid: bracket.id }),
  ]);
  const courtRows = (courts ?? []) as CourtRow[];
  const rosterRows = (roster ?? []) as RosterRow[];
  const me = rosterRows.find((r) => r.is_me);
  const myCourt = courtRows.find((c) => c.is_me)?.court_number;

  return (
    <>
      <section className="neon-card p-6">
        {bracket.assignment_status !== "confirmed" ? (
          <p className="text-blush/80">
            {me?.status === "confirmed" ? "You're confirmed! " : "Your spot is pending confirmation. "}
            Court assignments haven&apos;t been posted yet — check back here.
          </p>
        ) : myCourt ? (
          <p className="font-display text-xl text-white">
            You&apos;re on <span className="text-hot-pink">{courtName(myCourt, bracket.court_labels)}</span>
          </p>
        ) : (
          <p className="text-blush/80">You&apos;re sitting out this round.</p>
        )}
      </section>

      {bracket.assignment_status === "confirmed" && (
        <section className="space-y-4">
          <h2 className="heading-neon text-lg">Courts</h2>
          <CourtsGrid courts={groupCourts(courtRows)} totalCourts={bracket.num_courts} format={bracket.format} labels={bracket.court_labels} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="heading-neon text-lg">Confirmed players</h2>
        <ul className="flex flex-wrap gap-2">
          {rosterRows
            .filter((r) => r.status === "confirmed")
            .map((r) => (
              <li key={r.player_id} className={`chip chip-body ${r.is_me ? "text-hot-pink" : "text-blush/80"}`}>
                {r.name} · {Number(r.ntrp).toFixed(1)}
              </li>
            ))}
        </ul>
      </section>
    </>
  );
}
