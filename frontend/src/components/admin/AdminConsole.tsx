"use client";

import clsx from "clsx";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import { invalidateLanguageCache, useSignLanguages } from "@/lib/hooks";
import type { Sign, User } from "@/lib/types";
import { SignBrowser } from "../library/SignBrowser";
import { RequireAuth } from "../RequireAuth";
import { SignDetail } from "../library/SignDetail";
import { Alert, Button, Card, Container, EmptyState, PageHeader, Select, Spinner } from "../ui";
import { ImportPanel } from "./ImportPanel";
import { SignEditor } from "./SignEditor";
import { SignReviewPanel } from "./SignReviewPanel";
import { TranslationQueue } from "./TranslationQueue";
import { UsersPanel } from "./UsersPanel";

type Tab = "overview" | "dictionary" | "translations" | "import" | "assets" | "users";
type Stats = Awaited<ReturnType<typeof api.admin.stats>>;
type Asset = Awaited<ReturnType<typeof api.admin.assets>>[number];

function Overview({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.admin
      .stats()
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!stats) return <Spinner />;
  const s = stats.signs_by_status;
  const tiles: { label: string; value: number; tab?: Tab }[] = [
    { label: "Verified signs", value: s.verified ?? 0, tab: "dictionary" },
    { label: "Pending review", value: s.pending_review ?? 0, tab: "dictionary" },
    { label: "Drafts", value: s.draft ?? 0, tab: "dictionary" },
    { label: "Rejected", value: s.rejected ?? 0, tab: "dictionary" },
    { label: "Shared translations to review", value: stats.pending_translation_reviews, tab: "translations" },
    { label: "Translations made", value: stats.translations },
    { label: "Registered users", value: stats.users },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((t) => (
        <Card
          key={t.label}
          className={clsx("p-5", t.tab && "cursor-pointer transition hover:border-brand-300")}
          onClick={t.tab ? () => onOpen(t.tab!) : undefined}
        >
          <p className="text-sm text-slate-500">{t.label}</p>
          <p className="mt-1 text-3xl font-bold text-navy-900">{t.value}</p>
        </Card>
      ))}
    </div>
  );
}

function AssetsPanel() {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.admin
      .assets()
      .then(setAssets)
      .catch((err) => setError(err.message));
  }, []);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!assets) return <Spinner />;
  if (!assets.length)
    return (
      <EmptyState title="No animation files yet">
        Attach GLB, glTF, FBX, BVH or SiGML files to a sign from its reviewer actions in the Dictionary tab. The procedural
        avatar plays phonological data today. A GLB avatar adapter is needed to play uploaded motion files.
      </EmptyState>
    );
  return (
    <Card className="divide-y divide-slate-100">
      {assets.map((a) => (
        <div key={a.id} className="flex flex-col gap-1 p-4 text-sm md:flex-row md:items-center md:gap-4">
          <a href={a.url} target="_blank" rel="noreferrer" className="flex-1 font-medium text-brand-700 underline">
            {a.filename}
          </a>
          <span className="uppercase text-slate-500">{a.format}</span>
          <span className="text-slate-500">{(a.size_bytes / 1024).toFixed(0)} KB</span>
          <span className="text-slate-500">
            {a.source} · {a.license}
          </span>
        </div>
      ))}
    </Card>
  );
}

export function AdminScreen() {
  return <RequireAuth reviewer>{(user) => <AdminConsole user={user} />}</RequireAuth>;
}

export function AdminConsole({ user }: { user: User }) {
  const languages = useSignLanguages();
  const [tab, setTab] = useState<Tab>("overview");
  const [code, setCode] = useState("ase");
  const [selected, setSelected] = useState<Sign | null>(null);
  const [editing, setEditing] = useState<Sign | "new" | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const language = languages.data?.find((l) => l.code === code) ?? languages.data?.[0];
  const refresh = useCallback(() => {
    invalidateLanguageCache();
    setRefreshKey((k) => k + 1);
  }, []);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "dictionary", label: "Dictionary" },
    { id: "translations", label: "Translation reviews" },
    { id: "import", label: "Import" },
    { id: "assets", label: "Animation files" },
    ...(user.role === "admin" ? [{ id: "users" as Tab, label: "Users & roles" }] : []),
  ];

  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="Review console"
        title="Sign dictionary & review"
        description="Add and correct signs, attach animation files, import licensed datasets and approve translations. Every change is traceable."
      >
        {(tab === "dictionary" || tab === "import") && language && (
          <div className="flex gap-2">
            <Select value={language.code} onChange={(e) => setCode(e.target.value)} aria-label="Sign language" className="w-60">
              {languages.data?.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </Select>
            {tab === "dictionary" && (
              <Button onClick={() => setEditing("new")}>
                <Plus className="size-4" /> New sign
              </Button>
            )}
          </div>
        )}
      </PageHeader>

      <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={clsx(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-navy-800",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {languages.error && <Alert tone="error">{languages.error}</Alert>}

      {tab === "overview" && <Overview key={refreshKey} onOpen={setTab} />}
      {tab === "dictionary" && language && (
        <SignBrowser
          language={language}
          onSelect={setSelected}
          statusOptions={["pending_review", "draft", "verified", "rejected"]}
          refreshKey={refreshKey}
        />
      )}
      {tab === "translations" && <TranslationQueue />}
      {tab === "import" && language && <ImportPanel language={language} onImported={refresh} />}
      {tab === "assets" && <AssetsPanel />}
      {tab === "users" && user.role === "admin" && <UsersPanel currentUser={user} />}

      {selected && !editing && (
        <SignDetail sign={selected} onClose={() => setSelected(null)}>
          <SignReviewPanel
            key={selected.id}
            sign={selected}
            user={user}
            onChanged={(s) => {
              setSelected(s);
              refresh();
            }}
            onEdit={() => setEditing(selected)}
            onDeleted={() => {
              setSelected(null);
              refresh();
            }}
          />
        </SignDetail>
      )}

      {editing && language && (
        <SignEditor
          language={language}
          sign={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(s) => {
            setEditing(null);
            setSelected(s);
            refresh();
          }}
        />
      )}
    </Container>
  );
}
