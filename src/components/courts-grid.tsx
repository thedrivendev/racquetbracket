import type { Gender } from "@/lib/types";
import { courtName } from "@/lib/courts";

export type CourtPlayer = { id: string; name: string; ntrp: number; gender?: Gender; isMe?: boolean };
export type Court = { court: number; team1: CourtPlayer[]; team2: CourtPlayer[] };

export function groupCourts(
  rows: { court_number: number; team: number; player_id: string; name: string; ntrp: number; gender?: Gender; is_me?: boolean }[],
): Court[] {
  const map = new Map<number, Court>();
  for (const r of rows) {
    if (!map.has(r.court_number)) map.set(r.court_number, { court: r.court_number, team1: [], team2: [] });
    const p = { id: r.player_id, name: r.name, ntrp: Number(r.ntrp), gender: r.gender, isMe: r.is_me };
    map.get(r.court_number)![r.team === 1 ? "team1" : "team2"].push(p);
  }
  return [...map.values()].sort((a, b) => a.court - b.court);
}

/**
 * Draws every court in the bracket. Courts (or spots) the randomizer couldn't fill,
 * because there weren't enough confirmed players, show as open.
 */
export function CourtsGrid({
  courts,
  totalCourts,
  format,
  labels,
  draft = false,
}: {
  courts: Court[];
  totalCourts: number;
  format: "singles" | "doubles";
  /** court_labels from the bracket; blank entries show as "Court n". */
  labels?: string[];
  draft?: boolean;
}) {
  const byNumber = new Map(courts.map((c) => [c.court, c]));
  const count = Math.max(totalCourts, ...courts.map((c) => c.court), 0);
  const all = Array.from({ length: count }, (_, i) => byNumber.get(i + 1) ?? { court: i + 1, team1: [], team2: [] });

  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      {all.map((c) => (
        <li key={c.court}>
          <CourtCard court={c} label={courtName(c.court, labels)} format={format} draft={draft} />
        </li>
      ))}
    </ul>
  );
}

/** One court: header (number + Open/Draft badge) and the two sides of the net. */
export function CourtCard({
  court: c,
  label,
  format,
  draft = false,
}: {
  court: Court;
  /** Heading for the court; defaults to "Court n". */
  label?: string;
  format: "singles" | "doubles";
  draft?: boolean;
}) {
  const perSide = format === "singles" ? 1 : 2;
  const open = c.team1.length + c.team2.length === 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className={`font-display text-sm font-bold uppercase tracking-[0.2em] ${open ? "text-hot-pink/60" : "text-hot-pink"}`}>
          {label ?? courtName(c.court)}
        </span>
        {open ? <span className="chip text-blush/60">Open</span> : draft && <span className="chip text-sunset">Draft</span>}
      </div>
      <div className={`court-surface grid grid-cols-2 gap-6 p-4 ${open ? "opacity-60" : ""}`}>
        <Team players={c.team1} slots={perSide} />
        <Team players={c.team2} slots={perSide} align="right" />
      </div>
    </div>
  );
}

/** Female players first, then male; within that, higher NTRP above lower, then alphabetical. */
const GENDER_ORDER: Record<Gender, number> = { female: 0, male: 1 };
// Unknown gender (court data from before the gender migration) sorts between the two.
const genderRank = (p: CourtPlayer) => GENDER_ORDER[p.gender as Gender] ?? 0.5;
const byDisplayOrder = (a: CourtPlayer, b: CourtPlayer) =>
  genderRank(a) - genderRank(b) || b.ntrp - a.ntrp || a.name.localeCompare(b.name);

function Team({ players, slots, align = "left" }: { players: CourtPlayer[]; slots: number; align?: "left" | "right" }) {
  const empty = Math.max(0, slots - players.length);
  return (
    <ul className={`space-y-2 ${align === "right" ? "text-right" : ""}`}>
      {[...players].sort(byDisplayOrder).map((p) => (
        <li key={p.id} className={p.isMe ? "text-hot-pink" : "text-white"}>
          <div className="font-semibold leading-tight">{p.name}{p.isMe && " (you)"}</div>
          <div className="text-xs font-semibold text-neon-cyan">Rating {p.ntrp.toFixed(1)}</div>
        </li>
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <li key={`open-${i}`} className="text-blush/50">
          <div className="font-semibold italic leading-tight">Open</div>
          <div className="text-xs">&nbsp;</div>
        </li>
      ))}
    </ul>
  );
}
