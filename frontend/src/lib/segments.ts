import type { PlaybackSign, Segment, Sign, SignAnimation } from "./types";

/** Wraps a dictionary entry as a single playable segment for previews. */
export function signToSegment(sign: Pick<Sign, "id" | "gloss" | "meaning" | "category" | "verification_status" | "facial_expression" | "asset_url"> & { animation: SignAnimation | null }): Segment {
  const playback: PlaybackSign = {
    id: sign.id,
    gloss: sign.gloss,
    meaning: sign.meaning,
    category: sign.category,
    verification_status: sign.verification_status,
    facial_expression: sign.facial_expression,
    animation: sign.animation,
    asset_url: sign.asset_url,
  };
  return {
    index: 0,
    kind: "sign",
    source_text: sign.meaning,
    gloss: sign.gloss,
    status: sign.verification_status === "verified" ? "verified" : "unverified",
    sign: playback,
    letters: null,
    nonmanual: {},
    sentence_index: 0,
    reason: null,
  };
}

export const ANIMATION_TEMPLATE: SignAnimation = {
  version: 1,
  duration_ms: 900,
  repeat: 1,
  dominant: {
    keyframes: [
      { t: 0, handshape: "B", location: "neutral", palm: "forward", fingers: "up", offset: [0, 0, 0], path: "line" },
      { t: 1, handshape: "B", location: "neutral", palm: "forward", fingers: "up", offset: [0, 0, 0.1], path: "line" },
    ],
  },
  non_dominant: null,
  symmetric: false,
  nonmanual: { facial: "neutral", head: "none" },
};
