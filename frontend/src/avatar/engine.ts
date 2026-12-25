/**
 * Turns phonological sign specs into per-frame hand poses.
 *
 * Coordinate system: the avatar stands at the origin facing +Z (toward the camera), +Y up.
 * The avatar's right side is world -X. Directions "in"/"out" are relative to each hand's
 * side, so the same spec mirrors correctly for the non-dominant hand.
 */
import * as THREE from "three";

import type { Keyframe, PlaybackSign, Segment, SignAnimation } from "@/lib/types";
import { HANDSHAPES, LOCATIONS, type FingerCurl, type HandShape } from "./phonology";

export type Side = "right" | "left";

export interface HandPose {
  /** Palm centre in world space. */
  target: THREE.Vector3;
  /** Hand orientation: local +Y along the fingers, local +Z out of the palm. */
  quat: THREE.Quaternion;
  shape: HandShape;
}

export interface AvatarFrame {
  right: HandPose;
  left: HandPose;
  facial: string;
  head: string;
  /** Seconds since the current head movement started, for oscillation phase. */
  headTime: number;
}

export interface TimelineItem {
  index: number;
  segmentIndex: number;
  letterIndex: number | null;
  label: string;
  sign: PlaybackSign;
  anim: SignAnimation;
  start: number;
  end: number;
  facial: string;
  head: string;
}

export interface Timeline {
  items: TimelineItem[];
  duration: number;
  /** Segments whose sign has no phonological animation the procedural avatar can play. */
  skipped: number[];
}

const LEAD_MS = 450;
const SIGN_TRANSITION_MS = 300;
const LETTER_TRANSITION_MS = 160;

const sideSign = (side: Side) => (side === "right" ? -1 : 1);
const smooth = (x: number) => x * x * (3 - 2 * x);

export function directionVector(expr: string, side: Side): THREE.Vector3 {
  const v = new THREE.Vector3();
  for (const part of expr.split("+")) {
    switch (part.trim()) {
      case "up": v.y += 1; break;
      case "down": v.y -= 1; break;
      case "forward": v.z += 1; break;
      case "back": v.z -= 1; break;
      case "in": v.x -= sideSign(side); break;
      case "out": v.x += sideSign(side); break;
    }
  }
  return v.lengthSq() > 0 ? v.normalize() : new THREE.Vector3(0, 1, 0);
}

const _m = new THREE.Matrix4();

function basisQuaternion(fingers: THREE.Vector3, palm: THREE.Vector3): THREE.Quaternion {
  const y = fingers.clone().normalize();
  const z = palm.clone().sub(y.clone().multiplyScalar(palm.dot(y)));
  if (z.lengthSq() < 1e-6) {
    // Palm and finger directions were parallel; choose any perpendicular facing forward/up.
    z.set(0, 0, 1).sub(y.clone().multiplyScalar(y.z));
    if (z.lengthSq() < 1e-6) z.set(0, 1, 0).sub(y.clone().multiplyScalar(y.y));
  }
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  _m.makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(_m);
}

function bodyPoint(lateral: number, up: number, forward: number, side: Side) {
  return new THREE.Vector3(lateral * sideSign(side), up, forward);
}

function relativeAnchor(location: string, nd: HandPose): THREE.Vector3 {
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(nd.quat);
  const along = new THREE.Vector3(0, 1, 0).applyQuaternion(nd.quat);
  const p = nd.target.clone();
  switch (location) {
    case "nd_palm": return p.addScaledVector(normal, 0.03);
    case "nd_back": return p.addScaledVector(normal, -0.03);
    case "nd_fingers": return p.addScaledVector(along, 0.075).addScaledVector(normal, 0.025);
    case "nd_wrist": return p.addScaledVector(along, -0.06).addScaledVector(normal, -0.03);
    default: return p;
  }
}

export function resolveKeyframe(kf: Keyframe, side: Side, nd: HandPose | null): HandPose {
  const shape = HANDSHAPES[kf.handshape] ?? HANDSHAPES.relaxed;
  const quat = basisQuaternion(directionVector(kf.fingers, side), directionVector(kf.palm, side));
  const [ol, ou, of] = kf.offset ?? [0, 0, 0];
  let target: THREE.Vector3;
  if (kf.location.startsWith("nd_") && nd) {
    target = relativeAnchor(kf.location, nd).add(bodyPoint(ol, ou, of, side));
  } else {
    const [l, u, f] = LOCATIONS[kf.location] ?? LOCATIONS.neutral;
    target = bodyPoint(l + ol, u + ou, f + of, side);
  }
  return { target, quat, shape };
}

function lerpCurl(a: FingerCurl, b: FingerCurl, w: number): FingerCurl {
  return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
}

export function lerpShape(a: HandShape, b: HandShape, w: number): HandShape {
  return {
    index: lerpCurl(a.index, b.index, w),
    middle: lerpCurl(a.middle, b.middle, w),
    ring: lerpCurl(a.ring, b.ring, w),
    pinky: lerpCurl(a.pinky, b.pinky, w),
    spread: a.spread.map((s, i) => s + (b.spread[i] - s) * w) as HandShape["spread"],
    thumb: {
      abduct: a.thumb.abduct + (b.thumb.abduct - a.thumb.abduct) * w,
      oppose: a.thumb.oppose + (b.thumb.oppose - a.thumb.oppose) * w,
      mcp: a.thumb.mcp + (b.thumb.mcp - a.thumb.mcp) * w,
      ip: a.thumb.ip + (b.thumb.ip - a.thumb.ip) * w,
    },
  };
}

const FORWARD = new THREE.Vector3(0, 0, 1);

export function lerpPose(a: HandPose, b: HandPose, w: number, arc = false): HandPose {
  const target = a.target.clone().lerp(b.target, w);
  if (arc) {
    const delta = b.target.clone().sub(a.target);
    const len = delta.length();
    if (len > 1e-4) {
      const dir = delta.divideScalar(len);
      const bulge = FORWARD.clone().addScaledVector(dir, -FORWARD.dot(dir));
      if (bulge.lengthSq() > 1e-6) target.addScaledVector(bulge.normalize(), Math.sin(Math.PI * w) * len * 0.25);
    }
  }
  return { target, quat: a.quat.clone().slerp(b.quat, w), shape: lerpShape(a.shape, b.shape, w) };
}

function evalTrack(kfs: Keyframe[], v: number, side: Side, nd: HandPose | null): HandPose {
  if (kfs.length === 1 || v <= kfs[0].t) return resolveKeyframe(kfs[0], side, nd);
  const last = kfs[kfs.length - 1];
  if (v >= last.t) return resolveKeyframe(last, side, nd);
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (v >= a.t && v <= b.t) {
      const span = b.t - a.t;
      const w = span > 0 ? smooth((v - a.t) / span) : 1;
      return lerpPose(resolveKeyframe(a, side, nd), resolveKeyframe(b, side, nd), w, b.path === "arc");
    }
  }
  return resolveKeyframe(last, side, nd);
}

const REST_KEYFRAME: Keyframe = {
  t: 0, handshape: "relaxed", location: "rest", palm: "in", fingers: "forward+down",
};

export function restPose(side: Side): HandPose {
  return resolveKeyframe(REST_KEYFRAME, side, null);
}

const other = (side: Side): Side => (side === "right" ? "left" : "right");

export function evalSign(anim: SignAnimation, u: number, dominant: Side): Record<Side, HandPose> {
  const repeat = Math.max(1, anim.repeat || 1);
  const local = Math.min(1, Math.max(0, u)) * repeat;
  const v = u >= 1 ? 1 : local - Math.floor(local);
  const ndSide = other(dominant);

  let nd: HandPose;
  if (anim.non_dominant) nd = evalTrack(anim.non_dominant.keyframes, v, ndSide, null);
  else if (anim.symmetric) nd = evalTrack(anim.dominant.keyframes, v, ndSide, null);
  else nd = restPose(ndSide);

  const dom = evalTrack(anim.dominant.keyframes, v, dominant, nd);
  return { [dominant]: dom, [ndSide]: nd } as Record<Side, HandPose>;
}

export function buildTimeline(segments: Segment[]): Timeline {
  const items: TimelineItem[] = [];
  const skipped: number[] = [];
  let t = LEAD_MS;

  const push = (seg: Segment, sign: PlaybackSign, letterIndex: number | null, gap: number) => {
    const anim = sign.animation!;
    const duration = anim.duration_ms * (letterIndex === null ? 1 : 0.9);
    items.push({
      index: items.length,
      segmentIndex: seg.index,
      letterIndex,
      label: letterIndex === null ? sign.gloss : sign.meaning.toUpperCase(),
      sign,
      anim,
      start: t,
      end: t + duration,
      facial: seg.nonmanual.facial ?? anim.nonmanual.facial,
      head: seg.nonmanual.head ?? anim.nonmanual.head,
    });
    t += duration + gap;
  };

  for (const seg of segments) {
    if (seg.kind === "sign" && seg.sign) {
      if (seg.sign.animation) push(seg, seg.sign, null, SIGN_TRANSITION_MS);
      else skipped.push(seg.index);
    } else if (seg.kind === "fingerspelling" && seg.letters) {
      if (seg.letters.some((l) => !l.animation)) {
        skipped.push(seg.index);
        continue;
      }
      seg.letters.forEach((letter, i) =>
        push(seg, letter, i, i === seg.letters!.length - 1 ? SIGN_TRANSITION_MS : LETTER_TRANSITION_MS),
      );
    }
  }
  const duration = items.length ? items[items.length - 1].end + LEAD_MS : 0;
  return { items, duration, skipped };
}

export function sampleTimeline(timeline: Timeline, t: number, dominant: Side = "right"): AvatarFrame & { active: number } {
  const { items } = timeline;
  const rest = { right: restPose("right"), left: restPose("left") };
  if (!items.length) {
    return { ...rest, facial: "neutral", head: "none", headTime: 0, active: -1 };
  }

  let next = items.findIndex((it) => it.end > t);
  if (next === -1) next = items.length;
  const current = items[next];
  if (current && t >= current.start) {
    const u = (t - current.start) / (current.end - current.start);
    return {
      ...evalSign(current.anim, u, dominant),
      facial: current.facial,
      head: current.head,
      headTime: (t - current.start) / 1000,
      active: current.index,
    };
  }

  const prev = next > 0 ? items[next - 1] : null;
  const from = prev ? evalSign(prev.anim, 1, dominant) : rest;
  const to = current ? evalSign(current.anim, 0, dominant) : rest;
  const gapStart = prev ? prev.end : 0;
  const gapEnd = current ? current.start : timeline.duration;
  const w = smooth(Math.min(1, Math.max(0, (t - gapStart) / Math.max(1, gapEnd - gapStart))));
  const sameSentenceFace = w < 0.5 ? prev?.facial : current?.facial;
  return {
    right: lerpPose(from.right, to.right, w),
    left: lerpPose(from.left, to.left, w),
    facial: sameSentenceFace ?? "neutral",
    head: "none",
    headTime: 0,
    active: -1,
  };
}
