"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type MenuLink = { href: string; label: string };

/**
 * Phone-only navigation: a hamburger button that opens the menu as a full-screen
 * overlay. Built on <dialog>.showModal(), so focus stays in the menu, the page behind
 * is inert, and Escape closes it. Navigating to a page closes it too.
 */
export function MobileMenu({ links, logo }: { links: MenuLink[]; logo: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
    // Stop the page behind from scrolling while the overlay is up.
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open]);

  // Close after navigating (covers links and the browser back button).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="rounded p-2 text-neon-cyan hover:bg-neon-pink/10 hover:text-hot-pink"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <dialog
        ref={ref}
        id="mobile-menu"
        aria-label="Menu"
        className="mobile-menu"
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-hot-pink/30 px-4 py-3">
          {logo}
          <button
            ref={closeRef}
            type="button"
            className="rounded p-2 text-neon-cyan hover:bg-neon-pink/10 hover:text-hot-pink"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <nav className="flex flex-col gap-1 px-4 py-6 font-display text-lg uppercase tracking-widest">
          {links.map((l) => {
            const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-4 py-4 hover:bg-neon-pink/10 hover:text-hot-pink ${active ? "bg-neon-pink/10 text-hot-pink" : "text-neon-cyan"}`}
              >
                {l.label}
              </Link>
            );
          })}
          <form action="/auth/signout" method="post" className="mt-4 border-t border-hot-pink/30 pt-4">
            <button className="w-full rounded-lg px-4 py-4 text-left uppercase tracking-widest text-blush/70 hover:bg-neon-pink/10 hover:text-neon-pink">
              Sign out
            </button>
          </form>
        </nav>
      </dialog>
    </>
  );
}
