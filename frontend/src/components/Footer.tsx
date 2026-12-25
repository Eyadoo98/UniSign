import Link from "next/link";

import { Logo } from "./Logo";
import { Container } from "./ui";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/translate", label: "Sign translator" },
      { href: "/voice", label: "Voice translator" },
      { href: "/library", label: "Language library" },
    ],
  },
  {
    title: "Learn",
    links: [
      { href: "/how-it-works", label: "How it works" },
      { href: "/about", label: "About Signova" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create account" },
      { href: "/dashboard", label: "Dashboard" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-slate-200 bg-white">
      <Container className="grid gap-10 py-12 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-slate-500">
            Breaking barriers. Connecting everyone. Signova shows clearly which translations are verified by qualified
            signers. It is not a replacement for a professional interpreter.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-sm font-semibold text-navy-900">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-slate-500 hover:text-brand-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-slate-100 py-5 text-center text-xs text-slate-400">
        Signova AI. For important medical, legal or emergency communication, use a qualified human interpreter.
      </div>
    </footer>
  );
}
