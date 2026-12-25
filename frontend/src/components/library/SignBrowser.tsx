"use client";

import { Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { api } from "@/lib/api";
import type { Sign, SignLanguage } from "@/lib/types";
import { Alert, Button, EmptyState, Input, Select, Spinner, StatusBadge } from "../ui";

const PAGE = 48;

export function SignBrowser({
  language,
  onSelect,
  statusOptions = ["verified", "pending_review", "draft"],
  refreshKey = 0,
}: {
  language: SignLanguage;
  onSelect: (sign: Sign) => void;
  statusOptions?: string[];
  refreshKey?: number;
}) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [categories, setCategories] = useState<{ category: string; count: number }[]>([]);
  const [result, setResult] = useState<{ key: string; signs: Sign[]; total: number; error: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const filters = useMemo(() => ({ language: language.code, q: query, category, status }), [language.code, query, category, status]);
  const key = JSON.stringify([filters, refreshKey]);
  const current = result?.key === key ? result : null;
  const signs = current?.signs ?? [];
  const total = current?.total ?? 0;
  const error = current?.error ?? null;
  const loading = !current || loadingMore;

  useEffect(() => {
    const t = setTimeout(() => setQuery(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    api.categories(language.code).then(setCategories).catch(() => setCategories([]));
  }, [language.code, refreshKey]);

  useEffect(() => {
    let alive = true;
    api
      .signs({ ...filters, limit: PAGE, offset: 0 })
      .then((page) => alive && setResult({ key, signs: page.items, total: page.total, error: null }))
      .catch((err: Error) => alive && setResult({ key, signs: [], total: 0, error: err.message }));
    return () => {
      alive = false;
    };
  }, [filters, key]);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const page = await api.signs({ ...filters, limit: PAGE, offset: signs.length });
      setResult((prev) => (prev && prev.key === key ? { ...prev, signs: [...prev.signs, ...page.items], total: page.total } : prev));
    } catch (err) {
      setResult((prev) => (prev ? { ...prev, error: (err as Error).message } : prev));
    } finally {
      setLoadingMore(false);
    }
  }, [filters, key, signs.length]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_200px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search glosses or meanings" className="pl-9" aria-label="Search signs" />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.category} value={c.category}>
              {c.category} ({c.count})
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Verification status">
          <option value="">All statuses</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </Select>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {!loading && !error && signs.length === 0 && (
        <EmptyState title="No signs found">
          {total === 0 && !query && !category && !status
            ? `${language.name} has no signs in the dictionary yet. Signs are added by reviewers and imported from licensed datasets.`
            : "Try a different search or filter."}
        </EmptyState>
      )}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {signs.map((sign) => (
          <li key={sign.id}>
            <button
              onClick={() => onSelect(sign)}
              className="flex h-full w-full flex-col items-start gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-brand-300 hover:shadow-sm"
            >
              <span className="font-mono text-sm font-semibold text-navy-900">{sign.gloss}</span>
              <span className="text-sm text-slate-600">{sign.meaning}</span>
              <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                <StatusBadge status={sign.verification_status} />
                <span className="text-xs text-slate-400">{sign.category}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>
          Showing {signs.length} of {total}
        </span>
        {loading ? (
          <Spinner />
        ) : (
          signs.length < total && (
            <Button variant="outline" size="sm" onClick={loadMore}>
              Load more
            </Button>
          )
        )}
      </div>
    </div>
  );
}
