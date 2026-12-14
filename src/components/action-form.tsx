"use client";

import { useActionState } from "react";
import type { ActionState } from "@/app/brackets/actions";

/** A form bound to a server action that reports back an { ok | error } message. */
export function ActionForm({
  action,
  fields,
  label,
  pendingLabel = "Working…",
  className = "btn btn-pink",
  confirm,
  children,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  label: string;
  pendingLabel?: string;
  className?: string;
  confirm?: string;
  children?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-3"
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <button className={className} disabled={pending}>{pending ? pendingLabel : label}</button>
      {state && (
        <p role={state.error ? "alert" : "status"} className={`basis-full text-sm ${state.error ? "text-red-300" : "text-neon-cyan"}`}>
          {state.error ?? state.ok}
        </p>
      )}
    </form>
  );
}
