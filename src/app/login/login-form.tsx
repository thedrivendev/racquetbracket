"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toE164 } from "@/lib/phone";

type Tab = "admin" | "player";

export function LoginForm({ initialTab, next }: { initialTab: Tab; next: string }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  return (
    <div className="neon-card p-6 sm:p-8">
      <div className="mb-6 grid grid-cols-2 gap-2">
        {(["admin", "player"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`btn ${tab === t ? "btn-pink" : "btn-ghost"}`}
            aria-pressed={tab === t}
          >
            {t === "admin" ? "Admin" : "Player"}
          </button>
        ))}
      </div>
      {tab === "admin" ? <AdminForm next={next} /> : <PlayerForm next={next} />}
    </div>
  );
}

function AdminForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ kind: "error", text: error.message });
      else {
        router.replace(next);
        router.refresh();
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) setMsg({ kind: "error", text: error.message });
      else if (data.session) {
        router.replace(next);
        router.refresh();
      } else
        setMsg({
          kind: "info",
          text: "Check your email to confirm your account. A super admin must grant admin access before you can create brackets.",
        });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h1 className="heading-neon text-lg">{mode === "signin" ? "Admin sign in" : "Create admin account"}</h1>
      {mode === "signup" && (
        <div>
          <label className="field-label" htmlFor="fullName">Full name</label>
          <input id="fullName" className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
      )}
      <div>
        <label className="field-label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div>
        <label className="field-label" htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          minLength={8}
          className="field"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <Message msg={msg} />
      <button className="btn btn-pink w-full" disabled={busy}>
        {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
      </button>
      <button
        type="button"
        className="w-full text-sm text-neon-cyan hover:underline"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setMsg(null);
        }}
      >
        {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
      </button>
    </form>
  );
}

function PlayerForm({ next }: { next: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    const e164 = toE164(phone);
    if (!e164) return setMsg({ kind: "error", text: "Enter a valid mobile number." });
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signInWithOtp({ phone: e164 });
    setBusy(false);
    if (error) setMsg({ kind: "error", text: error.message });
    else setSentTo(e164);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!sentTo) return;
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.verifyOtp({ phone: sentTo, token: code.trim(), type: "sms" });
    setBusy(false);
    if (error) setMsg({ kind: "error", text: error.message });
    else {
      router.replace(next);
      router.refresh();
    }
  }

  return sentTo ? (
    <form onSubmit={verify} className="space-y-4">
      <h1 className="heading-neon text-lg">Enter your code</h1>
      <p className="text-sm text-blush/80">We texted a 6-digit code to {sentTo}.</p>
      <input
        className="field text-center font-display text-2xl tracking-[0.5em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        required
      />
      <Message msg={msg} />
      <button className="btn btn-cyan w-full" disabled={busy || code.length < 6}>
        {busy ? "Checking…" : "Verify"}
      </button>
      <button type="button" className="w-full text-sm text-neon-cyan hover:underline" onClick={() => setSentTo(null)}>
        Use a different number
      </button>
    </form>
  ) : (
    <form onSubmit={sendCode} className="space-y-4">
      <h1 className="heading-neon text-lg">Player sign in</h1>
      <p className="text-sm text-blush/80">Use the mobile number your bracket admin registered for you.</p>
      <div>
        <label className="field-label" htmlFor="phone">Mobile number</label>
        <input id="phone" type="tel" autoComplete="tel" className="field" placeholder="(555) 123-4567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
      </div>
      <Message msg={msg} />
      <button className="btn btn-cyan w-full" disabled={busy}>
        {busy ? "Sending…" : "Text me a code"}
      </button>
    </form>
  );
}

function Message({ msg }: { msg: { kind: "error" | "info"; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role={msg.kind === "error" ? "alert" : "status"} className={`text-sm ${msg.kind === "error" ? "text-red-300" : "text-neon-cyan"}`}>
      {msg.text}
    </p>
  );
}
