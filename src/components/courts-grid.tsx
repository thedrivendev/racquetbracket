export type CourtPlayer = { id: string; name: string; ntrp: number; isMe?: boolean };
export type Court = { court: number; team1: CourtPlayer[]; team2: CourtPlayer[] };

export function groupCourts(
  rows: { court_number: number; team: number; player_id: string; name: string; ntrp: number; is_me?: boolean }[],
): Court[] {
  const map = new Map<number, Court>();
  for (const r of rows) {
    if (!map.has(r.court_number)) map.set(r.court_number, { court: r.court_number, team1: [], team2: [] });
    const p = { id: r.player_id, name: r.name, ntrp: Number(r.ntrp), isMe: r.is_me };
    map.get(r.court_number)![r.team === 1 ? "team1" : "team2"].push(p);
  }
  return [...map.values()].sort((a, b) => a.court - b.court);
}

export function CourtsGrid({ courts, draft = false }: { courts: Court[]; draft?: boolean }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courts.map((c) => (
        <li key={c.court} className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold uppercase tracking-[0.2em] text-hot-pink">Court {c.court}</span>
            {draft && <span className="chip text-sunset">Draft</span>}
          </div>
          <div className="court-surface grid grid-cols-2 gap-6 p-4">
            <Team players={c.team1} />
            <Team players={c.team2} align="right" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Higher NTRP on the upper row, lower on the bottom row; ties stay alphabetical. */
const byLevelDesc = (a: CourtPlayer, b: CourtPlayer) => b.ntrp - a.ntrp || a.name.localeCompare(b.name);

function Team({ players, align = "left" }: { players: CourtPlayer[]; align?: "left" | "right" }) {
  return (
    <ul className={`space-y-2 ${align === "right" ? "text-right" : ""}`}>
      {[...players].sort(byLevelDesc).map((p) => (
        <li key={p.id} className={p.isMe ? "text-hot-pink" : "text-white"}>
          <div className="font-semibold leading-tight">{p.name}{p.isMe && " (you)"}</div>
          <div className="font-display text-[0.65rem] tracking-widest text-neon-cyan">NTRP {p.ntrp.toFixed(1)}</div>
        </li>
      ))}
    </ul>
  );
}
