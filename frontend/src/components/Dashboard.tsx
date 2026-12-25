"use client";

import { AudioLines, ExternalLink, Keyboard, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import { isReviewer } from "@/lib/auth";
import type { TranslationRecord, User } from "@/lib/types";
import { RequireAuth } from "./RequireAuth";
import { PREFILL_KEY } from "./translator/TranslatorWorkspace";
import { Alert, Button, ButtonLink, Card, Container, EmptyState, PageHeader, Spinner, StatusBadge } from "./ui";

type Stats = Awaited<ReturnType<typeof api.myStats>>;

export function DashboardScreen() {
  return <RequireAuth>{(user) => <Dashboard user={user} />}</RequireAuth>;
}

export function Dashboard({ user }: { user: User }) {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [records, setRecords] = useState<TranslationRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([api.myStats(), api.myTranslations(30)])
      .then(([s, r]) => {
        setStats(s);
        setRecords(r);
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const reopen = (r: TranslationRecord) => {
    window.sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ text: r.source_text, sign_language: r.sign_language_code }));
    router.push("/translate");
  };

  const remove = async (id: number) => {
    try {
      await api.deleteTranslation(id);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const tiles = [
    { label: "Translations", value: stats?.total ?? 0 },
    { label: "Verified", value: stats?.by_status.verified ?? 0 },
    { label: "Partially supported", value: stats?.by_status.partial ?? 0 },
    { label: "From voice", value: stats?.by_input_type.audio ?? 0 },
  ];

  return (
    <Container className="py-10">
      <PageHeader eyebrow="Dashboard" title={`Hi${user.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}`} description="Your translation activity and shortcuts.">
        <div className="flex gap-2">
          <ButtonLink href="/translate">
            <Keyboard className="size-4" /> New translation
          </ButtonLink>
          <ButtonLink href="/voice" variant="outline">
            <AudioLines className="size-4" /> Voice
          </ButtonLink>
        </div>
      </PageHeader>

      {error && <Alert tone="error" className="mb-6">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5">
            <p className="text-sm text-slate-500">{t.label}</p>
            <p className="mt-1 text-3xl font-bold text-navy-900">{stats ? t.value : "–"}</p>
          </Card>
        ))}
      </div>

      {isReviewer(user) && (
        <Card className="mt-6 flex flex-col items-start justify-between gap-4 p-5 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <ShieldCheck className="size-6 text-brand-600" />
            <div>
              <p className="font-semibold text-navy-900">You have {user.role} access</p>
              <p className="text-sm text-slate-500">Review signs, import datasets and approve shared translations.</p>
            </div>
          </div>
          <ButtonLink href="/admin" variant="secondary">
            Open review console
          </ButtonLink>
        </Card>
      )}

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-navy-900">Recent translations</h2>
        {!records ? (
          <Spinner />
        ) : records.length === 0 ? (
          <EmptyState title="No translations yet">Translations you make while signed in appear here.</EmptyState>
        ) : (
          <Card className="divide-y divide-slate-100">
            {records.map((r) => (
              <div key={r.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-navy-900" dir="auto">
                    {r.source_text}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs text-brand-700">{r.gloss || "—"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{r.sign_language_code.toUpperCase()}</span>
                  <span>{r.input_type === "audio" ? "Voice" : "Text"}</span>
                  <StatusBadge status={r.status} />
                  {r.review_status !== "unreviewed" && <StatusBadge status={r.review_status} />}
                  <span>{new Date(r.created_at).toLocaleString()}</span>
                  <Button size="sm" variant="ghost" onClick={() => reopen(r)} aria-label="Open in translator">
                    <ExternalLink className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(r.id)} aria-label="Delete">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </Container>
  );
}
