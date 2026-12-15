"use client";

import { useActionState, useRef } from "react";
import { useConfirm, type ConfirmOptions } from "./confirm-dialog";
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
  /** Ask in a modal before submitting: a message, or full dialog options. */
  confirm?: string | ConfirmOptions;
  children?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const { confirm: ask, dialog } = useConfirm();
  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={async (e) => {
        if (!confirm) return;
        // Second pass: the user accepted in the modal, so let this submit through.
        if (confirmed.current) {
          confirmed.current = false;
          return;
        }
        e.preventDefault();
        const opts = typeof confirm === "string" ? { message: confirm } : confirm;
        if (await ask(opts)) {
          confirmed.current = true;
          formRef.current?.requestSubmit();
        }
      }}
      className="flex flex-wrap items-center gap-3"
    >
      {dialog}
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
