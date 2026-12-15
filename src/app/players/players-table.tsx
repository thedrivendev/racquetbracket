"use client";

import { useMemo, useState } from "react";
import type { Player } from "@/lib/types";
import { formatPhone } from "@/lib/phone";
import { deletePlayer } from "./actions";
import { PlayerForm } from "./player-form";
import { ConfirmButton } from "@/components/confirm-button";

export function PlayersTable({ players, currentUserId, isSuperAdmin }: { players: Player[]; currentUserId: string; isSuperAdmin: boolean }) {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return players;
    return players.filter((p) => p.name.toLowerCase().includes(s) || (p.email ?? "").includes(s) || p.phone.includes(s.replace(/\D/g, "") || "~") || Number(p.ntrp).toFixed(1) === s);
  }, [players, q]);

  if (players.length === 0) return <p className="text-blush/70">No players yet. Register your first player above.</p>;

  return (
    <div className="space-y-4">
      <input className="field max-w-sm" placeholder="Search name, phone, email, or rating…" value={q} onChange={(e) => setQ(e.target.value)} />
      {/* Mobile: one card per player so every detail and action stays on screen */}
      <ul className="divide-y divide-hot-pink/20 md:hidden">
        {filtered.map((p) => {
          const canEdit = isSuperAdmin || p.created_by === currentUserId;
          return (
            <li key={p.id} className="min-w-0 space-y-2 py-3">
              {editing === p.id ? (
                <PlayerForm player={p} onDone={() => setEditing(null)} />
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                    <GenderChip gender={p.gender} />
                    <span className="chip chip-body shrink-0 text-hot-pink">{Number(p.ntrp).toFixed(1)}</span>
                  </div>
                  <div className="whitespace-nowrap text-sm tabular-nums text-blush/80">{formatPhone(p.phone)}</div>
                  {p.email && (
                    <a href={`mailto:${p.email}`} className="block truncate text-sm text-blush/80 hover:text-hot-pink">
                      {p.email}
                    </a>
                  )}
                  {canEdit && <PlayerActions player={p} onEdit={() => setEditing(p.id)} stacked />}
                </>
              )}
            </li>
          );
        })}
      </ul>

      {/* Tablet and up: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="font-display text-[0.65rem] uppercase tracking-widest text-neon-cyan">
            <tr>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Mobile</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Gender</th>
              <th className="py-2 pr-4">Rating</th>
              <th className="w-px whitespace-nowrap py-2 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const canEdit = isSuperAdmin || p.created_by === currentUserId;
              if (editing === p.id)
                return (
                  <tr key={p.id} className="border-t border-hot-pink/20">
                    <td colSpan={6} className="py-3">
                      <PlayerForm player={p} onDone={() => setEditing(null)} />
                    </td>
                  </tr>
                );
              return (
                <tr key={p.id} className="border-t border-hot-pink/20">
                  <td className="py-2 pr-4 font-semibold">{p.name}</td>
                  <td className="py-2 pr-4 tabular-nums text-blush/80">{formatPhone(p.phone)}</td>
                  <td className="py-2 pr-4 text-blush/80">
                    {p.email ? <a href={`mailto:${p.email}`} className="hover:text-hot-pink">{p.email}</a> : <span className="text-blush/40">—</span>}
                  </td>
                  <td className="py-2 pr-4 capitalize text-blush/80">{p.gender}</td>
                  <td className="py-2 pr-4"><span className="chip chip-body text-hot-pink">{Number(p.ntrp).toFixed(1)}</span></td>
                  <td className="w-px whitespace-nowrap py-2">
                    {canEdit && <PlayerActions player={p} onEdit={() => setEditing(p.id)} />}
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

function PlayerActions({ player, onEdit, stacked = false }: { player: Player; onEdit: () => void; stacked?: boolean }) {
  return (
    <div className={stacked ? "grid grid-cols-2 gap-2" : "flex gap-2"}>
      <button className={`btn btn-ghost !px-3 !py-1 ${stacked ? "w-full" : ""}`} onClick={onEdit}>
        Edit
      </button>
      <form action={deletePlayer}>
        <input type="hidden" name="id" value={player.id} />
        <ConfirmButton
          className={`btn btn-danger !px-3 !py-1 ${stacked ? "w-full" : ""}`}
          title="Delete player?"
          message={`Delete ${player.name}? They will be removed from every bracket.`}
          confirmLabel="Delete"
        >
          Delete
        </ConfirmButton>
      </form>
    </div>
  );
}

function GenderChip({ gender }: { gender: Player["gender"] }) {
  if (gender !== "female" && gender !== "male") return null;
  return (
    <span className="chip chip-body shrink-0 text-neon-cyan" title={gender === "female" ? "Female" : "Male"}>
      <span aria-hidden="true">{gender === "female" ? "F" : "M"}</span>
      <span className="sr-only">{gender === "female" ? "Female" : "Male"}</span>
    </span>
  );
}
