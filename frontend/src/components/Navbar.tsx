"use client";

import clsx from "clsx";
import { LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { isReviewer, useAuth } from "@/lib/auth";
import { Logo } from "./Logo";
import { buttonClass, Container } from "./ui";

const LINKS = [
  { href: "/translate", label: "Translator" },
  { href: "/voice", label: "Voice" },
  { href: "/sign-to-text", label: "Camera" },
  { href: "/library", label: "Language Library" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/about", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const linkClass = (href: string) =>
    clsx(
      "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
      pathname === href ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:text-navy-900",
    );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {loading ? null : user ? (
            <>
              {isReviewer(user) && (
                <Link href="/admin" className={buttonClass("ghost", "sm")}>
                  <ShieldCheck className="size-4" /> Review
                </Link>
              )}
              <Link href="/dashboard" className={buttonClass("ghost", "sm")}>
                <LayoutDashboard className="size-4" /> Dashboard
              </Link>
              <Link href="/settings" className={buttonClass("ghost", "sm")} aria-label="Account settings">
                <Settings className="size-4" />
              </Link>
              <button onClick={logout} className={buttonClass("ghost", "sm")} aria-label="Sign out">
                <LogOut className="size-4" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost", "sm")}>
                Sign in
              </Link>
              <Link href="/register" className={buttonClass("primary", "sm")}>
                Get started
              </Link>
            </>
          )}
        </div>
        <button
          className="rounded-lg p-2 text-navy-800 lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </Container>
      {open && (
        <div className="border-t border-slate-200 bg-white lg:hidden">
          <Container className="flex flex-col gap-1 py-3">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={linkClass(l.href)} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-slate-200" />
            {user ? (
              <>
                {isReviewer(user) && (
                  <Link href="/admin" className={linkClass("/admin")} onClick={() => setOpen(false)}>
                    Review console
                  </Link>
                )}
                <Link href="/dashboard" className={linkClass("/dashboard")} onClick={() => setOpen(false)}>
                  Dashboard
                </Link>
                <Link href="/settings" className={linkClass("/settings")} onClick={() => setOpen(false)}>
                  Account settings
                </Link>
                <button
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600"
                  onClick={() => {
                    logout();
                    setOpen(false);
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex gap-2">
                <Link href="/login" className={buttonClass("outline", "sm", "flex-1")} onClick={() => setOpen(false)}>
                  Sign in
                </Link>
                <Link href="/register" className={buttonClass("primary", "sm", "flex-1")} onClick={() => setOpen(false)}>
                  Get started
                </Link>
              </div>
            )}
          </Container>
        </div>
      )}
    </header>
  );
}
