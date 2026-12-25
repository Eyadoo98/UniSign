"use client";

import { useState } from "react";

import { api } from "@/lib/api";
import type { ImportResult, SignLanguage } from "@/lib/types";
import { Alert, Button, Card, Input, Label, Select, Textarea } from "../ui";

const JSON_EXAMPLE = `[
  {
    "gloss": "HELLO",
    "meaning": "hello",
    "alternative_meanings": ["hi"],
    "category": "greetings",
    "handshape": "B",
    "hand_position": "Forehead",
    "movement_description": "Salute outward",
    "animation": { ... }
  }
]`;

function DatasetImport({ language, onImported }: { language: SignLanguage; onImported: () => void }) {
  const [kind, setKind] = useState<"json" | "sigml">("json");
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("");
  const [license, setLicense] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    form.append("sign_language", language.code);
    form.append("source", source);
    form.append("license", license);
    try {
      setResult(await api.admin.importFile(kind, form));
      onImported();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <h3 className="font-semibold text-navy-900">Import a dataset into {language.name}</h3>
      <p className="mt-1 text-sm text-slate-600">
        JSON imports enter as <em>pending review</em>, and SiGML imports as <em>draft</em>. Nothing becomes verified without a
        reviewer. Only import data you have the right to use.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor="im-kind">Format</Label>
            <Select id="im-kind" value={kind} onChange={(e) => setKind(e.target.value as "json" | "sigml")}>
              <option value="json">Signova JSON</option>
              <option value="sigml">SiGML (HamNoSys subset)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="im-file">File</Label>
            <input
              id="im-file"
              type="file"
              accept={kind === "json" ? ".json" : ".sigml,.xml"}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full pt-2 text-sm"
            />
          </div>
          <div>
            <Label htmlFor="im-src">Source</Label>
            <Input id="im-src" value={source} onChange={(e) => setSource(e.target.value)} required placeholder="Dataset name / URL" />
          </div>
          <div>
            <Label htmlFor="im-lic">Licence</Label>
            <Input id="im-lic" value={license} onChange={(e) => setLicense(e.target.value)} required placeholder="e.g. CC-BY-4.0" />
          </div>
        </div>
        <Button type="submit" loading={busy} disabled={!file || !source || !license}>
          Import
        </Button>
      </form>
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
      {result && (
        <Alert tone={result.errors.length ? "warning" : "success"} className="mt-3" title="Import finished">
          <p>
            Created {result.created.length}, skipped {result.skipped.length} existing, {result.errors.length} errors.
          </p>
          {result.errors.length > 0 && (
            <pre className="mt-2 max-h-48 overflow-auto rounded bg-white/70 p-2 text-xs">{JSON.stringify(result.errors, null, 2)}</pre>
          )}
        </Alert>
      )}
      {kind === "json" && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-brand-700">JSON format</summary>
          <pre className="mt-2 overflow-auto rounded-lg bg-slate-50 p-3 text-xs">{JSON_EXAMPLE}</pre>
        </details>
      )}
    </Card>
  );
}

function MemoryEntry({ language }: { language: SignLanguage }) {
  const [text, setText] = useState("");
  const [glosses, setGlosses] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.admin.addMemory({ text, sign_language: language.code, glosses: glosses.split(/\s+/).filter(Boolean), notes });
      setMsg({ tone: "success", text: "Saved to translation memory." });
      setText("");
      setGlosses("");
      setNotes("");
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <h3 className="font-semibold text-navy-900">Add a reviewed sentence translation</h3>
      <p className="mt-1 text-sm text-slate-600">
        Record how a qualified signer translates a whole sentence. Future translations of this exact sentence use your sequence.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div>
          <Label htmlFor="tm-text">Sentence ({language.gloss_language})</Label>
          <Input id="tm-text" value={text} onChange={(e) => setText(e.target.value)} required dir="auto" />
        </div>
        <div>
          <Label htmlFor="tm-gloss" hint="(space-separated, must exist in the dictionary)">
            Sign sequence
          </Label>
          <Input id="tm-gloss" value={glosses} onChange={(e) => setGlosses(e.target.value)} required className="font-mono" />
        </div>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" aria-label="Notes" />
        <Button type="submit" loading={busy} disabled={!text.trim() || !glosses.trim()}>
          Save
        </Button>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </form>
    </Card>
  );
}

export function ImportPanel({ language, onImported }: { language: SignLanguage; onImported: () => void }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <DatasetImport language={language} onImported={onImported} />
      <MemoryEntry language={language} />
    </div>
  );
}
