"use client";

import clsx from "clsx";
import { PlayCircle } from "lucide-react";

import type { TranslationResult } from "@/lib/types";
import { Alert, Card, StatusBadge } from "../ui";

const STATUS_COPY = {
  verified: {
    tone: "success" as const,
    title: "Verified translation",
    body: "Every sign and the sentence structure have been approved by qualified reviewers.",
  },
  partial: {
    tone: "warning" as const,
    title: "Partially supported translation",
    body: "Some parts are unverified, fingerspelled, missing or rule-generated. Review the details below before relying on it.",
  },
  unsupported: {
    tone: "error" as const,
    title: "Cannot translate reliably",
    body: "Signova does not have the signs needed for this sentence in the selected sign language.",
  },
};

export function ResultPanel({
  result,
  transcript,
  activeSegment,
  onPlaySegment,
}: {
  result: TranslationResult;
  transcript: string | null;
  activeSegment: number | null;
  onPlaySegment: (index: number) => void;
}) {
  const copy = STATUS_COPY[result.status];
  return (
    <div className="space-y-4">
      <Alert tone={copy.tone} title={copy.title}>
        {copy.body}
      </Alert>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Original sentence</p>
          <p className="mt-1 text-navy-900" dir="auto">
            {result.input_text}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Source language: <span className="font-medium">{result.source_language}</span>
            {result.language_detection.detected && ` (auto-detected, ${Math.round(result.language_detection.confidence * 100)}% confidence)`}
          </p>
          {result.machine_translation && (
            <p className="mt-2 text-sm text-slate-600">
              Machine-translated for lookup: <span dir="auto">“{result.machine_translation.text}”</span>
            </p>
          )}
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Recognized speech transcript</p>
          {transcript ? (
            <p className="mt-1 text-navy-900" dir="auto">
              {transcript}
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-400">No audio input for this translation.</p>
          )}
          <p className="mt-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">Sign gloss</p>
          <p className="mt-1 font-mono text-sm font-semibold tracking-wide text-brand-700">{result.gloss || "—"}</p>
        </Card>
      </div>

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-navy-900">Individual signs</p>
          <p className="text-xs text-slate-500">
            {result.sign_language.name} · {result.grammar_profile.name}
            {result.used_translation_memory && " · reviewer-approved sentence"}
          </p>
        </div>
        {result.segments.length === 0 ? (
          <p className="text-sm text-slate-500">No signs were produced.</p>
        ) : (
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {result.segments.map((seg) => {
              const playable = seg.kind !== "unsupported";
              return (
                <li key={seg.index}>
                  <button
                    type="button"
                    disabled={!playable}
                    onClick={() => onPlaySegment(seg.index)}
                    className={clsx(
                      "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                      activeSegment === seg.index ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-brand-200",
                      !playable && "cursor-default bg-slate-50 opacity-80",
                    )}
                  >
                    {playable ? <PlayCircle className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden /> : <span className="size-5 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-sm font-semibold text-navy-900">{seg.gloss}</span>
                        <StatusBadge status={seg.status} />
                      </span>
                      <span className="mt-0.5 block text-sm text-slate-600" dir="auto">
                        “{seg.source_text}”{seg.sign && seg.sign.meaning !== seg.source_text && ` · means “${seg.sign.meaning}”`}
                      </span>
                      {seg.nonmanual.facial && seg.nonmanual.facial !== "neutral" && (
                        <span className="mt-0.5 block text-xs text-slate-500">Face: {seg.nonmanual.facial.replace("_", " ")}</span>
                      )}
                      {seg.nonmanual.head && seg.nonmanual.head !== "none" && (
                        <span className="block text-xs text-slate-500">Head: {seg.nonmanual.head.replace("_", " ")}</span>
                      )}
                      {seg.reason && <span className="mt-1 block text-xs text-slate-500">{seg.reason}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {result.warnings.length > 0 && (
        <Alert tone="warning" title="Limitations of this translation">
          <ul className="list-disc space-y-1 pl-4">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}
      {result.notes.length > 0 && (
        <Alert tone="info" title="How this was produced">
          <ul className="list-disc space-y-1 pl-4">
            {result.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}
