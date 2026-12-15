import Link from "next/link";
import { isAdminRole, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatEventTime } from "@/lib/time";
import type { Bracket } from "@/lib/types";
import { StatusChip } from "@/components/status-chip";
import { CloneBracket } from "@/components/clone-bracket";

type Row = Bracket & { bracket_players: { status: string }[] };

export default async function Dashboard() {
  const profile = await requireUser();
  const admin = isAdminRole(profile);
  const supabase = await createClient();

  // RLS limits this to brackets the user manages (all, for the super admin) or plays in.
  const { data } = await supabase
    .from("brackets")
    .select("*, bracket_players(status)")
    .order("event_at", { ascending: true, nullsFirst: false });
  const brackets = (data ?? []) as Row[];
  const managed = brackets.filter((b) => profile.role === "super_admin" || b.created_by === profile.id);
  const playing = brackets.filter((b) => !managed.includes(b));

  let noPlayerRecord = false;
  if (!admin) {
    const { count } = await supabase.from("players").select("id", { count: "exact", head: true });
    noPlayerRecord = !count;
  }

  return (
    <div className="space-y-10">
      {admin && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="heading-neon text-2xl">{profile.role === "super_admin" ? "All brackets" : "Your brackets"}</h1>
            <div className="flex flex-wrap gap-3">
              <CloneBracket
                brackets={managed.map((b) => ({ id: b.id, name: b.name, label: `${b.name} · ${formatEventTime(b.event_at)}` }))}
              />
              <Link href="/brackets/new" className="btn btn-pink">+ New bracket</Link>
            </div>
          </div>
          <BracketGrid brackets={managed} empty="No brackets yet — create your first one." />
        </section>
      )}

      {(!admin || playing.length > 0) && (
        <section className="space-y-4">
          <h2 className="heading-neon text-xl">My courts</h2>
          {noPlayerRecord ? (
            <p className="neon-card p-6 text-blush/80">
              We couldn&apos;t find a player registered with your phone number. Ask your bracket admin to register you.
            </p>
          ) : (
            <BracketGrid brackets={playing} empty="You're not on any brackets yet." />
          )}
        </section>
      )}

      {!admin && profile.email && (
        <p className="text-sm text-blush/60">
          Signed in as {profile.email}. Your account doesn&apos;t have admin access yet — a super admin can grant it.
        </p>
      )}
    </div>
  );
}

function BracketGrid({ brackets, empty }: { brackets: Row[]; empty: string }) {
  if (!brackets.length) return <p className="neon-card p-6 text-blush/70">{empty}</p>;
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 [&>li]:min-w-0">
      {brackets.map((b) => {
        const confirmed = b.bracket_players.filter((p) => p.status === "confirmed").length;
        return (
          <li key={b.id}>
            {/* The button's link stretches over the whole card, so the card stays clickable. */}
            <div className="neon-card relative flex h-full flex-col p-5 transition hover:shadow-[0_0_32px_rgb(255_43_214/0.45)]">
              <div className="mb-2 flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-white">{b.name}</h3>
                {b.assignment_status !== "none" && <StatusChip status={b.assignment_status} />}
              </div>
              <p className="text-sm text-neon-cyan">{formatEventTime(b.event_at)}</p>
              {b.location && <p className="text-sm text-blush/70">{b.location}</p>}
              <p className="mt-3 text-xs uppercase tracking-widest text-blush/60">
                {b.format} · {b.num_courts} court{b.num_courts === 1 ? "" : "s"} · {confirmed}/{b.bracket_players.length} confirmed
              </p>
              <div className="mt-auto pt-4">
                <Link
                  href={`/brackets/${b.id}`}
                  aria-label={`View bracket ${b.name}`}
                  className="btn btn-ghost w-full after:absolute after:inset-0 after:rounded-2xl after:content-['']"
                >
                  View bracket
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
