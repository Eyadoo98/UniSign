import Link from "next/link";

export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="signova-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#16215a" />
          <stop offset="0.6" stopColor="#6845f5" />
          <stop offset="1" stopColor="#5cc8f5" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#signova-g)" />
      <path
        d="M14 27.5c-2.2-1.6-3.4-4-3.4-6.7V14a1.6 1.6 0 1 1 3.2 0v4.5M13.8 18.5V11a1.6 1.6 0 1 1 3.2 0v7m0-1.5V9.8a1.6 1.6 0 1 1 3.2 0V17m0-5.6a1.6 1.6 0 1 1 3.2 0v8.8c1-1.7 2.6-2.4 3.8-1.8.7.4.8 1.2.4 1.9l-3.3 5.3A7 7 0 0 1 17 29"
        fill="none"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Signova AI home">
      <LogoMark />
      <span className="text-lg font-bold tracking-tight text-navy-900">
        Signova <span className="text-brand-gradient">AI</span>
      </span>
    </Link>
  );
}
