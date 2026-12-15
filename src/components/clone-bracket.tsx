"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { cloneBracket, type ActionState } from "@/app/brackets/actions";

export type CloneSource = { id: string; name: string; label: string };

/**
 * "Clone bracket" button + modal: pick a bracket, give the copy a new name and date.
 * Everything else (format, courts, mode, location, notes, roster) is carried over by
 * the cloneBracket action, with every player unconfirmed and no courts assigned.
 */
export function CloneBracket({ brackets }: { brackets: CloneSource[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [sourceId, setSourceId] = useState("");
  const [name, setName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(cloneBracket, undefined);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function chooseSource(id: string) {
    setSourceId(id);
    // Suggest a name until the user types their own.
    if (!nameEdited) {
      const source = brackets.find((b) => b.id === id);
      setName(source ? `${source.name} (copy)` : "");
    }
  }

  function close() {
    if (!pending) setOpen(false);
  }

  if (brackets.length === 0) return null;

  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>
        Clone bracket
      </button>

      <dialog
        ref={ref}
        className="confirm-dialog"
        aria-labelledby="clone-bracket-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <form action={action} className="space-y-4 p-6">
          <h2 id="clone-bracket-title" className="heading-neon text-lg">
            Clone bracket
          </h2>
          <p className="text-sm text-blush/80">
            Copies the format, courts, assignment mode, location, notes and roster. Every player starts unconfirmed and no
            courts are assigned.
          </p>

          <div>
            <label htmlFor="clone-source" className="field-label">
              Bracket to clone
            </label>
            <select
              id="clone-source"
              name="source_id"
              className="field"
              required
              value={sourceId}
              onChange={(e) => chooseSource(e.target.value)}
            >
              <option value="" disabled>
                Choose a bracket…
              </option>
              {brackets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="clone-name" className="field-label">
              New bracket name
            </label>
            <input
              id="clone-name"
              name="name"
              className="field"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameEdited(true);
              }}
            />
          </div>

          <div>
            <label htmlFor="clone-date" className="field-label">
              Date &amp; time
            </label>
            <input id="clone-date" name="event_at" type="datetime-local" className="field" required />
          </div>

          {state?.error && (
            <p role="alert" className="text-sm text-red-300">
              {state.error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className="btn btn-ghost" onClick={close} disabled={pending}>
              Cancel
            </button>
            <button className="btn btn-pink" disabled={pending}>
              {pending ? "Cloning…" : "Clone bracket"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
