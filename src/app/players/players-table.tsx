"use client";

import { useMemo, useState } from "react";
import type { Player } from "@/lib/types";
import { formatPhone } from "@/lib/phone";
import { deletePlayer } from "./actions";
import { PlayerForm } from "./player-form";

export function PlayersTable({ players, currentUserId, isSuperAdmin }: { players: Player[]; currentUserId: string; isSuperAdmin: boolean }) {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return players;
    return players.filter((p) => p.name.toLowerCase().includes(s) || p.phone.includes(s.replace(/\D/g, "") || "~") || Number(p.ntrp).toFixed(1) === s);
  }, [players, q]);

  if (players.length === 0) return <p className="text-blush/70">No players yet. Register your first player above.</p>;

  return (
    <div className="space-y-4">
      <input className="field max-w-sm" placeholder="Search name, phone, or NTRP…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="font-display text-[0.65rem] uppercase tracking-widest text-neon-cyan">
            <tr>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Mobile</th>
              <th className="py-2 pr-4">Gender</th>
              <th className="py-2 pr-4">NTRP</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const canEdit = isSuperAdmin || p.created_by === currentUserId;
              if (editing === p.id)
                return (
                  <tr key={p.id} className="border-t border-hot-pink/20">
                    <td colSpan={5} className="py-3">
                      <PlayerForm player={p} onDone={() => setEditing(null)} />
                    </td>
                  </tr>
                );
              return (
                <tr key={p.id} className="border-t border-hot-pink/20">
                  <td className="py-2 pr-4 font-semibold">{p.name}</td>
                  <td className="py-2 pr-4 tabular-nums text-blush/80">{formatPhone(p.phone)}</td>
                  <td className="py-2 pr-4 capitalize text-blush/80">{p.gender}</td>
                  <td className="py-2 pr-4"><span className="chip text-hot-pink">{Number(p.ntrp).toFixed(1)}</span></td>
                  <td className="py-2 text-right">
                    {canEdit && (
                      <div className="flex justify-end gap-2">
                        <button className="btn btn-ghost !px-3 !py-1" onClick={() => setEditing(p.id)}>Edit</button>
                        <form
                          action={deletePlayer}
                          onSubmit={(e) => {
                            if (!window.confirm(`Delete ${p.name}? They will be removed from every bracket.`)) e.preventDefault();
                          }}
                        >
                          <input type="hidden" name="id" value={p.id} />
                          <button className="btn btn-danger !px-3 !py-1">Delete</button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
