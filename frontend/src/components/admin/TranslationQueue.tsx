"use client";

import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { TranslationRecord } from "@/lib/types";
import { Alert, Button, Card, EmptyState, Input, Label, Select, Spinner, StatusBadge, Textarea } from "../ui";

function QueueItem({ record, onDone }: { record: TranslationRecord; onDone: () => void }) {
  const [glosses, setGlosses] = useState(record.gloss);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = async (decision: "approved" | "rejected") => {
    setBusy(decision);
    setError(null);
    try {
      await api.admin.reviewTranslation(record.id, {
        decision,
        notes,
        corrected_glosses: decision === "approved" ? glosses.split(/\s+/).filter(Boolean) : undefined,
      });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>{record.sign_language_code.toUpperCase()}</span>
        <StatusBadge status={record.status} />
        <span>{new Date(record.created_at).toLocaleString()}</span>
      </div>
      <p className="text-navy-900" dir="auto">
        {record.source_text}
      </p>
      <div>
        <Label htmlFor={`g-${record.id}`} hint="(space-separated glosses in signing order)">
          Approved sign sequence
        </Label>
        <Input id={`g-${record.id}`} value={glosses} onChange={(e) => setGlosses(e.target.value)} className="font-mono" />
      </div>
      <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" aria-label="Notes" />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decide("approved")} loading={busy === "approved"} disabled={!glosses.trim()}>
          Approve into translation memory
        </Button>
        <Button size="sm" variant="outline" onClick={() => decide("rejected")} loading={busy === "rejected"}>
          Reject
        </Button>
      </div>
    </Card>
  );
}

export function TranslationQueue() {
  const [filter, setFilter] = useState("unreviewed");
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; records: TranslationRecord[] | null; error: string | null } | null>(null);

  const key = `${filter}:${version}`;
  const current = result?.key === key ? result : null;
  const records = current?.records ?? null;
  const error = current?.error ?? null;
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    api.admin
      .translationQueue(filter)
      .then((r) => alive && setResult({ key, records: r, error: null }))
      .catch((err: Error) => alive && setResult({ key, records: [], error: err.message }));
    return () => {
      alive = false;
    };
  }, [filter, key]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="max-w-2xl text-sm text-slate-600">
          Translations users chose to share. Correct the gloss sequence and approve it, and the exact sentence will be returned
          as a verified translation in future (once every sign in it is verified).
        </p>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="md:w-48" aria-label="Filter">
          <option value="unreviewed">Awaiting review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {!records ? (
        <Spinner />
      ) : records.length === 0 ? (
        <EmptyState title="Nothing here">No shared translations with this status.</EmptyState>
      ) : filter === "unreviewed" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {records.map((r) => (
            <QueueItem key={r.id} record={r} onDone={reload} />
          ))}
        </div>
      ) : (
        <Card className="divide-y divide-slate-100">
          {records.map((r) => (
            <div key={r.id} className="p-4 text-sm">
              <p className="text-navy-900" dir="auto">
                {r.source_text}
              </p>
              <p className="mt-1 font-mono text-xs text-brand-700">{r.gloss}</p>
              {r.reviewer_notes && <p className="mt-1 text-slate-500">{r.reviewer_notes}</p>}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
