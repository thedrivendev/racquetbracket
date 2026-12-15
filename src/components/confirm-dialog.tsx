"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ConfirmOptions = {
  message: string;
  title?: string;
  /** Text of the accept button. Defaults to "Confirm". */
  confirmLabel?: string;
  /** "danger" styles the accept button for destructive actions. */
  tone?: "default" | "danger";
};

/**
 * Modal confirmation built on the native <dialog> element: showModal() puts it in the
 * top layer, traps focus, and makes the rest of the page inert. Escape or a click on
 * the backdrop cancels.
 */
export function ConfirmDialog({
  open,
  options,
  onClose,
}: {
  open: boolean;
  options: ConfirmOptions | null;
  onClose: (accepted: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const danger = options?.tone === "danger";
  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      // Escape key
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
      // Click on the backdrop (the dialog element itself, outside its content box)
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(false);
      }}
    >
      {options && (
        <div className="space-y-5 p-6">
          <h2 id="confirm-dialog-title" className="heading-neon text-lg">
            {options.title ?? "Are you sure?"}
          </h2>
          <p id="confirm-dialog-message" className="text-blush/90">
            {options.message}
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${danger ? "btn-danger" : "btn-cyan"}`}
              onClick={() => onClose(true)}
            >
              {options.confirmLabel ?? "Confirm"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** Promise-based confirm: `if (await confirm({ message })) …`. Render `dialog` once in the component. */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((accepted: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmOptions) => {
    resolver.current?.(false);
    setOptions(opts);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const onClose = useCallback((accepted: boolean) => {
    resolver.current?.(accepted);
    resolver.current = null;
    setOptions(null);
  }, []);

  const dialog = <ConfirmDialog open={options !== null} options={options} onClose={onClose} />;
  return { confirm, dialog };
}
