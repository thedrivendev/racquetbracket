"use client";

import { useMemo, useState } from "react";
import { addPlayers } from "@/app/brackets/actions";
import type { Player } from "@/lib/types";

export function AddPlayers({ bracketId, available }: { bracketId: string; available: Player[] }) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? available.filter((p) => p.name.toLowerCase().includes(s) || Number(p.ntrp).toFixed(1) === s) : available;
  }, [available, q]);

  if (!available.length) return <p className="text-sm text-blush/70">Everyone in the roster is already on this bracket.</p>;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <form action={async (fd) => { await addPlayers(fd); setSelected(new Set()); }} className="space-y-3">
      <input type="hidden" name="bracket_id" value={bracketId} />
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="player_id" value={id} />
      ))}
      <div className="flex flex-wrap gap-3">
        <input className="field max-w-xs" placeholder="Filter by name or rating…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn-ghost" onClick={() => setSelected(new Set(shown.map((p) => p.id)))}>Select shown</button>
        <button className="btn btn-cyan" disabled={!selected.size}>Add {selected.size || ""} to bracket</button>
      </div>
      <ul className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-neon-pink/10">
              <input type="checkbox" className="accent-neon-pink" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
              <span className="flex-1">{p.name}</span>
              <span className="chip chip-body text-hot-pink">{Number(p.ntrp).toFixed(1)}</span>
            </label>
          </li>
        ))}
      </ul>
    </form>
  );
}
