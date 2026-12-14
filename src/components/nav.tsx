import Link from "next/link";
import { getCurrentProfile, isAdminRole } from "@/lib/auth";
import { Logo } from "./logo";

export async function Nav() {
  const profile = await getCurrentProfile();
  const admin = isAdminRole(profile);

  return (
    <header className="border-b border-hot-pink/30 bg-night/60 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo />
        {profile && (
          <nav className="flex flex-wrap items-center gap-1 font-display text-xs uppercase tracking-widest">
            <NavLink href="/dashboard">Brackets</NavLink>
            {admin && <NavLink href="/players">Players</NavLink>}
            {profile.role === "super_admin" && <NavLink href="/admin/users">Users</NavLink>}
            <form action="/auth/signout" method="post">
              <button className="rounded px-3 py-2 text-blush/70 hover:text-neon-pink">Sign out</button>
            </form>
          </nav>
        )}
      </div>
    </header>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded px-3 py-2 text-neon-cyan hover:bg-neon-pink/10 hover:text-hot-pink">
      {children}
    </Link>
  );
}
