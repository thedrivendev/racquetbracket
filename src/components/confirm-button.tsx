"use client";

import { useRef } from "react";
import { useConfirm, type ConfirmOptions } from "./confirm-dialog";

/** Submit button that asks for confirmation in a modal first. Usable inside server-rendered forms. */
export function ConfirmButton({
  message,
  title,
  confirmLabel,
  tone = "danger",
  className,
  children,
}: ConfirmOptions & { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const { confirm, dialog } = useConfirm();
  return (
    <>
      <button
        ref={ref}
        className={className}
        onClick={async (e) => {
          e.preventDefault();
          const button = ref.current;
          if (button && (await confirm({ message, title, confirmLabel, tone }))) button.form?.requestSubmit(button);
        }}
      >
        {children}
      </button>
      {dialog}
    </>
  );
}
