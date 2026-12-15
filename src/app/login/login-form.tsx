"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatEventTime } from "@/lib/time";
import { CourtCard, type Court } from "@/components/courts-grid";
import { PhoneInput } from "@/components/phone-input";
import { courtName } from "@/lib/courts";
import { lookupCourts, type LookupPlayer, type LookupResult, type LookupState } from "./actions";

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
      {tab === "admin" ? <AdminForm next={next} /> : <PlayerLookup />}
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

function PlayerLookup() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupCourts, undefined);
  const [showForm, setShowForm] = useState(true);

  if (state?.result && !showForm && !pending) {
    return <LookupResults result={state.result} onBack={() => setShowForm(true)} />;
  }

  return (
    <form action={action} onSubmit={() => setShowForm(false)} className="space-y-4">
      <h1 className="heading-neon text-lg">Find my court</h1>
      <p className="text-sm text-blush/80">Enter the mobile number your bracket admin registered for you.</p>
      <div>
        <label className="field-label" htmlFor="phone">Mobile number</label>
        <PhoneInput id="phone" name="phone" />
      </div>
      {state?.error && <Message msg={{ kind: "error", text: state.error }} />}
      <button className="btn btn-cyan w-full" disabled={pending}>
        {pending ? "Looking up…" : "Show my court"}
      </button>
    </form>
  );
}

function LookupResults({ result, onBack }: { result: LookupResult; onBack: () => void }) {
  return (
    <div className="space-y-5">
      <h1 className="heading-neon text-lg">Hi, {result.player.split(" ")[0]}!</h1>
      {result.brackets.length === 0 ? (
        <p className="text-blush/80">You&apos;re not on any upcoming brackets.</p>
      ) : (
        <ul className="space-y-6">
          {result.brackets.map((b, i) => (
            <li key={i} className="space-y-3 border-t border-hot-pink/20 pt-4 first:border-t-0 first:pt-0">
              <div>
                <p className="font-display text-base font-bold text-white">{b.name}</p>
                <p className="text-sm text-neon-cyan">{formatEventTime(b.event_at)}</p>
                {b.location && <p className="text-sm text-blush/70">{b.location}</p>}
              </div>
              {!b.posted ? (
                <p className="text-sm text-blush/80">
                  {b.roster_status === "pending" ? "Your spot is pending confirmation. " : "You're confirmed! "}
                  Courts haven&apos;t been posted yet. Check back closer to game time.
                </p>
              ) : b.court && b.players ? (
                <CourtCard court={toCourt(b.court, b.players)} label={b.court_label?.trim() || courtName(b.court)} format={b.format} />
              ) : (
                <p className="text-sm text-blush/80">You&apos;re sitting out this round.</p>
              )}
              {b.notes && <p className="text-xs text-blush/60">{b.notes}</p>}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-ghost w-full" onClick={onBack}>
        Look up another number
      </button>
    </div>
  );
}

function toCourt(number: number, players: LookupPlayer[]): Court {
  const toPlayer = (p: LookupPlayer, i: number) => ({
    id: `${p.team}-${i}-${p.name}`,
    name: p.name,
    ntrp: Number(p.ntrp),
    gender: p.gender ?? undefined,
    isMe: p.is_me,
  });
  return {
    court: number,
    team1: players.filter((p) => p.team === 1).map(toPlayer),
    team2: players.filter((p) => p.team === 2).map(toPlayer),
  };
}

function Message({ msg }: { msg: { kind: "error" | "info"; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role={msg.kind === "error" ? "alert" : "status"} className={`text-sm ${msg.kind === "error" ? "text-red-300" : "text-neon-cyan"}`}>
      {msg.text}
    </p>
  );
}
