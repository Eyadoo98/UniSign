"use client";

import clsx from "clsx";
import { Globe2 } from "lucide-react";
import { useState } from "react";

import { useSignLanguages } from "@/lib/hooks";
import type { Sign } from "@/lib/types";
import { Alert, Spinner, StatusBadge } from "../ui";
import { SignBrowser } from "./SignBrowser";
import { SignDetail } from "./SignDetail";

export function LibraryBrowser() {
  const { data: languages, error, loading } = useSignLanguages();
  const [selectedCode, setSelectedCode] = useState("ase");
  const [sign, setSign] = useState<Sign | null>(null);

  if (loading) return <Spinner label="Loading sign languages…" />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!languages?.length) return <Alert tone="info">No sign languages are configured yet.</Alert>;

  const selected = languages.find((l) => l.code === selectedCode) ?? languages[0];

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {languages.map((lang) => {
          const counts = lang.sign_counts;
          const totalSigns = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
          return (
            <button
              key={lang.code}
              onClick={() => setSelectedCode(lang.code)}
              className={clsx(
                "flex flex-col gap-2 rounded-2xl border bg-white p-4 text-left transition",
                lang.code === selected.code ? "border-brand-500 ring-2 ring-brand-500/20" : "border-slate-200 hover:border-brand-200",
              )}
              aria-pressed={lang.code === selected.code}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-navy-900">{lang.name}</p>
                  <p className="text-sm text-slate-500" dir="auto">
                    {lang.native_name}
                  </p>
                </div>
                <StatusBadge status={lang.status} />
              </div>
              <p className="text-xs text-slate-500">{lang.region}</p>
              <div className="mt-auto flex gap-3 pt-2 text-xs text-slate-600">
                <span>
                  <strong className="text-emerald-700">{counts.verified ?? 0}</strong> verified
                </span>
                <span>
                  <strong className="text-amber-700">{(counts.draft ?? 0) + (counts.pending_review ?? 0)}</strong> in review
                </span>
                <span>{totalSigns} total</span>
              </div>
            </button>
          );
        })}
      </div>

      <section>
        <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
              <Globe2 className="size-6 text-brand-600" /> {selected.name}
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">{selected.description}</p>
          </div>
          <div className="text-xs text-slate-500">
            Dictionary indexed by: <strong>{selected.gloss_language}</strong> · Fingerspelling:{" "}
            <strong>{selected.fingerspelling.replace("_", "-")}</strong>
          </div>
        </div>
        <SignBrowser language={selected} onSelect={setSign} />
      </section>

      {sign && <SignDetail sign={sign} onClose={() => setSign(null)} />}
    </div>
  );
}
