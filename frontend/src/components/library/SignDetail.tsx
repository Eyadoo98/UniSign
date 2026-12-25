"use client";

import { X } from "lucide-react";
import { useEffect, useMemo } from "react";

import { AvatarViewer } from "@/avatar/AvatarViewer";
import { signToSegment } from "@/lib/segments";
import type { Sign } from "@/lib/types";
import { Alert, Badge, StatusBadge } from "../ui";

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  if (!value || (Array.isArray(value) && value.length === 0)) return null;
  return (
    <div className="grid grid-cols-[130px_1fr] gap-3 border-b border-slate-100 py-2 text-sm last:border-0">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-navy-900">{value}</dd>
    </div>
  );
}

export function SignDetail({ sign, onClose, children }: { sign: Sign; onClose: () => void; children?: React.ReactNode }) {
  const segments = useMemo(() => [signToSegment(sign)], [sign]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/40 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal aria-label={`Sign ${sign.gloss}`}>
      <div className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="font-mono text-xl font-bold text-navy-900">{sign.gloss}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusBadge status={sign.verification_status} />
              <Badge>{sign.category}</Badge>
              <span className="text-xs text-slate-500">{sign.sign_language_code.toUpperCase()}</span>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="space-y-5 p-5">
          {sign.animation ? (
            <AvatarViewer segments={segments} loop compact className="h-[360px]" />
          ) : (
            <Alert tone="info">This sign has no phonological animation data yet, so it can&apos;t be previewed on the avatar.</Alert>
          )}
          {sign.verification_status !== "verified" && (
            <Alert tone="warning">
              This sign has not been verified by a qualified reviewer. The description may be inaccurate or show only one regional
              variant.
            </Alert>
          )}
          <dl>
            <Row label="Meaning" value={sign.meaning} />
            <Row label="Also means" value={sign.alternative_meanings.join(", ")} />
            <Row label="Handshape" value={sign.handshape} />
            <Row label="Hand position" value={sign.hand_position} />
            <Row label="Movement" value={sign.movement_description} />
            <Row label="Facial expression" value={sign.facial_expression} />
            <Row
              label="Examples"
              value={
                sign.example_sentences.length ? (
                  <ul className="list-disc pl-4">
                    {sign.example_sentences.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                ) : null
              }
            />
            <Row label="Source" value={sign.source} />
            <Row label="Licence" value={sign.license} />
            <Row label="Verified" value={sign.verified_at ? new Date(sign.verified_at).toLocaleDateString() : null} />
            <Row label="Notes" value={sign.notes} />
            <Row
              label="3D asset"
              value={
                sign.asset_url ? (
                  <a href={sign.asset_url} className="text-brand-700 underline" target="_blank" rel="noreferrer">
                    Download animation file
                  </a>
                ) : null
              }
            />
          </dl>
          {children}
        </div>
      </div>
    </div>
  );
}
