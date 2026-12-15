"use client";

import { useActionState, useEffect, useRef } from "react";
import { createPlayer, updatePlayer, type FormState } from "./actions";
import { GENDERS, NTRP_LEVELS, type Player } from "@/lib/types";
import { formatPhone } from "@/lib/phone";

export function PlayerForm({ player, onDone }: { player?: Player; onDone?: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(player ? updatePlayer : createPlayer, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      if (!player) formRef.current?.reset();
      onDone?.();
    }
  }, [state, player, onDone]);

  return (
    <form ref={formRef} action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1.4fr_1.8fr_1fr_0.8fr_auto] lg:items-end">
      {player && <input type="hidden" name="id" value={player.id} />}
      <div>
        <label className="field-label">Name</label>
        <input name="name" className="field" defaultValue={player?.name} placeholder="John Smith" required />
      </div>
      <div>
        <label className="field-label">Mobile</label>
        <input name="phone" type="tel" className="field" defaultValue={player ? formatPhone(player.phone) : ""} placeholder="(555) 123-4567" required />
      </div>
      <div>
        <label className="field-label">Email</label>
        <input name="email" type="email" className="field" defaultValue={player?.email ?? ""} placeholder="john@example.com" autoComplete="off" />
      </div>
      <div>
        <label className="field-label">Gender</label>
        <select name="gender" className="field" defaultValue={player?.gender ?? ""} required>
          <option value="" disabled>Select…</option>
          {GENDERS.map((g) => (
            <option key={g.value} value={g.value}>{g.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label">Rating</label>
        <select name="ntrp" className="field" defaultValue={player ? Number(player.ntrp).toFixed(1) : ""} required>
          <option value="" disabled>Select…</option>
          {NTRP_LEVELS.map((n) => (
            <option key={n} value={n.toFixed(1)}>{n.toFixed(1)}</option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <button className="btn btn-pink" disabled={pending}>{pending ? "Saving…" : player ? "Save" : "Register"}</button>
        {player && <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>}
      </div>
      {(state?.error || (state?.ok && !player)) && (
        <p role={state.error ? "alert" : "status"} className={`text-sm sm:col-span-2 lg:col-span-6 ${state.error ? "text-red-300" : "text-neon-cyan"}`}>
          {state.error ?? state.ok}
        </p>
      )}
    </form>
  );
}
