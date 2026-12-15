"use client";

import { useActionState, useRef } from "react";
import { PhoneInput } from "@/components/phone-input";
import { changePassword, updateAccount, type AccountState } from "./actions";

function Message({ state }: { state: AccountState }) {
  if (!state) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={`text-sm ${state.error ? "text-red-300" : "text-neon-cyan"}`}>
      {state.error ?? state.ok}
    </p>
  );
}

export function ProfileForm({
  fullName,
  email,
  phone,
  pendingEmail,
}: {
  fullName: string;
  email: string;
  phone: string;
  pendingEmail: string | null;
}) {
  const [state, action, pending] = useActionState(updateAccount, undefined);
  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor="full_name">Name</label>
        <input id="full_name" name="full_name" className="field" defaultValue={fullName} autoComplete="name" maxLength={80} required />
      </div>
      <div>
        <label className="field-label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="field" defaultValue={email} autoComplete="email" required />
        {pendingEmail && (
          <p className="mt-1 text-xs text-sunset">Waiting for you to confirm {pendingEmail}.</p>
        )}
      </div>
      <div>
        <label className="field-label" htmlFor="phone">Phone</label>
        <PhoneInput id="phone" name="phone" defaultValue={phone} required={false} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn btn-pink" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function PasswordForm({ email }: { email: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: AccountState, fd: FormData) => {
    const result = await changePassword(prev, fd);
    if (result?.ok) formRef.current?.reset();
    return result;
  }, undefined);
  return (
    <form ref={formRef} action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-3 [&>*]:min-w-0">
      {/* Lets password managers pair the new password with this account */}
      <input type="text" name="username" autoComplete="username" value={email} className="hidden" aria-hidden="true" tabIndex={-1} readOnly />
      <div>
        <label className="field-label" htmlFor="current_password">Current password</label>
        <input id="current_password" name="current_password" type="password" className="field" autoComplete="current-password" required />
      </div>
      <div>
        <label className="field-label" htmlFor="new_password">New password</label>
        <input id="new_password" name="new_password" type="password" className="field" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="field-label" htmlFor="confirm_password">Confirm new password</label>
        <input id="confirm_password" name="confirm_password" type="password" className="field" autoComplete="new-password" minLength={8} required />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button className="btn btn-cyan" disabled={pending}>{pending ? "Updating…" : "Change password"}</button>
        <Message state={state} />
      </div>
    </form>
  );
}
