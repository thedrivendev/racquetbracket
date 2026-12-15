"use client";

import { useActionState, useState } from "react";
import { createBracket, updateBracket, type ActionState } from "@/app/brackets/actions";
import type { Bracket } from "@/lib/types";
import { COURT_LABEL_MAX } from "@/lib/courts";

export function BracketForm({ bracket, eventInput }: { bracket?: Bracket; eventInput?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(bracket ? updateBracket : createBracket, undefined);
  const [numCourts, setNumCourts] = useState(String(bracket?.num_courts ?? 4));
  // Kept even for courts beyond the current count, so lowering and raising the count doesn't lose labels.
  const [labels, setLabels] = useState<string[]>(bracket?.court_labels ?? []);
  const courtCount = Math.min(50, Math.max(1, Math.floor(Number(numCourts)) || 1));
  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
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
        <input
          name="num_courts"
          type="text"
          inputMode="numeric"
          pattern="([1-9]|[1-4][0-9]|50)"
          title="A whole number from 1 to 50"
          maxLength={2}
          className="field"
          value={numCourts}
          // Whole numbers only: drop anything that isn't a digit (., e, -, +) and leading zeros.
          onChange={(e) => setNumCourts(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 2))}
          required
        />
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="field-label">Court labels</legend>
        <p className="mb-2 text-xs text-blush/60">Optional. Leave a court blank to show it as &ldquo;Court 1&rdquo;, &ldquo;Court 2&rdquo;…</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: courtCount }, (_, i) => (
            <input
              key={i}
              name="court_label"
              aria-label={`Label for court ${i + 1}`}
              className="field"
              placeholder={`Court ${i + 1}`}
              maxLength={COURT_LABEL_MAX}
              value={labels[i] ?? ""}
              onChange={(e) => {
                const next = [...labels];
                next[i] = e.target.value;
                setLabels(next);
              }}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className="field-label">Court assignment</legend>
        <div className="flex flex-col gap-2 pt-1">
          <ModeOption value="random" title="Random" hint="Anyone with anyone" defaultChecked={(bracket?.mode ?? "random") === "random"} />
          <ModeOption value="combo" title="Combo" hint="Mixed rating pairs" defaultChecked={bracket?.mode === "combo"} />
          <ModeOption value="mixed" title="Mixed" hint="Female and male pairs" defaultChecked={bracket?.mode === "mixed"} />
        </div>
      </fieldset>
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
