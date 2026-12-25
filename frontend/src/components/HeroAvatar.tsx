"use client";

import { useEffect, useState } from "react";

import { AvatarViewer } from "@/avatar/AvatarViewer";
import { api } from "@/lib/api";
import type { Segment } from "@/lib/types";

/** Plays a real translation from the API on the landing page; nothing is pre-baked. */
export function HeroAvatar() {
  const [segments, setSegments] = useState<Segment[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .translate({ text: "Hello! Thank you.", source_language: "en", sign_language: "ase" })
      .then((res) => setSegments(res.segments.filter((s) => s.kind !== "unsupported")))
      .catch(() => setError(true));
  }, []);

  return (
    <div className="relative">
      <AvatarViewer segments={segments} loop compact className="h-[440px] shadow-xl shadow-brand-600/10" />
      <p className="mt-3 text-center text-xs text-slate-500">
        {error
          ? "Live demo unavailable: start the Signova API to see the avatar sign."
          : "Live output for “Hello! Thank you.” in ASL. These are draft signs awaiting expert review."}
      </p>
    </div>
  );
}
