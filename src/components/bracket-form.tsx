"use client";

import { useActionState } from "react";
import { createBracket, updateBracket, type ActionState } from "@/app/brackets/actions";
import type { Bracket } from "@/lib/types";

export function BracketForm({ bracket, eventInput }: { bracket?: Bracket; eventInput?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(bracket ? updateBracket : createBracket, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {bracket && <input type="hidden" name="id" value={bracket.id} />}
      <div className="sm:col-span-2">
        <label className="field-label">Bracket name</label>
        <input name="name" className="field" defaultValue={bracket?.name} placeholder="Thursday Night Doubles" required />
      </div>
      <fieldset>
        <legend className="field-label">Format</legend>
        <div className="flex gap-4 pt-1">
          {(["doubles", "singles"] as const).map((f) => (
            <label key={f} className="flex items-center gap-2 capitalize">
              <input type="radio" name="format" value={f} defaultChecked={(bracket?.format ?? "doubles") === f} className="accent-neon-pink" />
              {f}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="field-label">Number of courts</label>
        <input name="num_courts" type="number" min={1} max={50} className="field" defaultValue={bracket?.num_courts ?? 4} required />
      </div>
      <div>
        <label className="field-label">Date &amp; time</label>
        <input name="event_at" type="datetime-local" className="field" defaultValue={eventInput} />
      </div>
      <div>
        <label className="field-label">Location</label>
        <input name="location" className="field" defaultValue={bracket?.location ?? ""} placeholder="Neon Park Tennis Center" />
      </div>
      <div className="sm:col-span-2">
        <label className="field-label">Notes for players</label>
        <textarea name="notes" rows={2} className="field" defaultValue={bracket?.notes ?? ""} />
      </div>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button className="btn btn-pink" disabled={pending}>{pending ? "Saving…" : bracket ? "Save changes" : "Create bracket"}</button>
        {state && (
          <p role={state.error ? "alert" : "status"} className={`text-sm ${state.error ? "text-red-300" : "text-neon-cyan"}`}>
            {state.error ?? state.ok}
          </p>
        )}
      </div>
    </form>
  );
}
