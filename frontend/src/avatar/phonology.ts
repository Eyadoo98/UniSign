/**
 * Numeric definitions for the phonological codes used in sign animation specs.
 * Keep the code lists in sync with backend/app/animation/phonology.py.
 */

/** Flexion of [MCP, PIP, DIP] joints, 0 = straight, 1 = fully bent. */
export type FingerCurl = [number, number, number];

export interface ThumbPose {
  /** 0 = alongside the index finger, 1 = fully out to the side (L shape). */
  abduct: number;
  /** 0 = in the palm plane, 1 = rotated across the front of the palm. */
  oppose: number;
  mcp: number;
  ip: number;
}

export interface HandShape {
  index: FingerCurl;
  middle: FingerCurl;
  ring: FingerCurl;
  pinky: FingerCurl;
  /** Sideways angle per finger [index, middle, ring, pinky]; positive leans toward the thumb. */
  spread: [number, number, number, number];
  thumb: ThumbPose;
}

const STRAIGHT: FingerCurl = [0, 0, 0];
const FIST: FingerCurl = [1, 1, 0.8];
const CURVE_C: FingerCurl = [0.35, 0.45, 0.3];
const CURVE_O: FingerCurl = [0.55, 0.7, 0.5];
const FLAT_O: FingerCurl = [0.75, 0.15, 0.1];
const BENT: FingerCurl = [1, 0, 0];
const CLAW: FingerCurl = [0.15, 0.8, 0.6];
const HOOK: FingerCurl = [0.3, 1, 0.9];
const TUCKED: FingerCurl = [1, 0.9, 0.6];

const T_ACROSS: ThumbPose = { abduct: 0, oppose: 1, mcp: 0.5, ip: 0.3 };
const T_SIDE: ThumbPose = { abduct: 0.1, oppose: 0, mcp: 0, ip: 0 };
const T_OUT: ThumbPose = { abduct: 1, oppose: 0, mcp: 0, ip: 0 };
const T_FOLDED: ThumbPose = { abduct: 0, oppose: 0.9, mcp: 0.55, ip: 0.35 };
const NO_SPREAD: [number, number, number, number] = [0, 0, 0, 0];
const SPREAD_5: [number, number, number, number] = [0.2, 0.05, -0.1, -0.25];

function shape(
  index: FingerCurl,
  middle: FingerCurl,
  ring: FingerCurl,
  pinky: FingerCurl,
  thumb: ThumbPose,
  spread: [number, number, number, number] = NO_SPREAD,
): HandShape {
  return { index, middle, ring, pinky, thumb, spread };
}

export const HANDSHAPES: Record<string, HandShape> = {
  A: shape(FIST, FIST, FIST, FIST, T_SIDE),
  open_A: shape(FIST, FIST, FIST, FIST, { abduct: 0.5, oppose: 0, mcp: 0, ip: 0 }),
  B: shape(STRAIGHT, STRAIGHT, STRAIGHT, STRAIGHT, T_FOLDED),
  open_B: shape(STRAIGHT, STRAIGHT, STRAIGHT, STRAIGHT, { abduct: 0.15, oppose: 0, mcp: 0, ip: 0 }),
  bent_B: shape(BENT, BENT, BENT, BENT, { abduct: 0.15, oppose: 0, mcp: 0, ip: 0 }),
  C: shape(CURVE_C, CURVE_C, CURVE_C, CURVE_C, { abduct: 0.5, oppose: 0.6, mcp: 0.2, ip: 0.1 }),
  D: shape(STRAIGHT, [0.6, 0.75, 0.5], [0.6, 0.75, 0.5], [0.6, 0.75, 0.5], { abduct: 0.2, oppose: 1, mcp: 0.4, ip: 0.3 }),
  E: shape([0.55, 1, 0.9], [0.55, 1, 0.9], [0.55, 1, 0.9], [0.55, 1, 0.9], { abduct: 0, oppose: 1, mcp: 0.75, ip: 0.8 }),
  F: shape([0.55, 0.65, 0.45], STRAIGHT, STRAIGHT, STRAIGHT, { abduct: 0.3, oppose: 0.8, mcp: 0.3, ip: 0.3 }, [0, 0, -0.1, -0.2]),
  G: shape(STRAIGHT, FIST, FIST, FIST, { abduct: 0.35, oppose: 0, mcp: 0, ip: 0 }),
  H: shape(STRAIGHT, STRAIGHT, FIST, FIST, T_ACROSS),
  I: shape(FIST, FIST, FIST, STRAIGHT, T_ACROSS),
  K: shape(STRAIGHT, [0.35, 0, 0], FIST, FIST, { abduct: 0.3, oppose: 0.6, mcp: 0.1, ip: 0 }, [0.1, -0.15, 0, 0]),
  L: shape(STRAIGHT, FIST, FIST, FIST, T_OUT),
  M: shape(TUCKED, TUCKED, TUCKED, FIST, { abduct: 0, oppose: 1, mcp: 0.9, ip: 0.6 }),
  N: shape(TUCKED, TUCKED, FIST, FIST, { abduct: 0, oppose: 1, mcp: 0.8, ip: 0.5 }),
  O: shape(CURVE_O, CURVE_O, CURVE_O, CURVE_O, { abduct: 0.3, oppose: 0.9, mcp: 0.35, ip: 0.35 }),
  R: shape(STRAIGHT, STRAIGHT, FIST, FIST, T_ACROSS, [-0.12, 0.2, 0, 0]),
  S: shape(FIST, FIST, FIST, FIST, T_ACROSS),
  T: shape([0.85, 0.9, 0.5], FIST, FIST, FIST, { abduct: 0, oppose: 0.8, mcp: 0.6, ip: 0.2 }),
  U: shape(STRAIGHT, STRAIGHT, FIST, FIST, T_ACROSS),
  V: shape(STRAIGHT, STRAIGHT, FIST, FIST, T_ACROSS, [0.25, -0.15, 0, 0]),
  W: shape(STRAIGHT, STRAIGHT, STRAIGHT, FIST, { abduct: 0, oppose: 1, mcp: 0.7, ip: 0.5 }, [0.25, 0, -0.25, 0]),
  X: shape(HOOK, FIST, FIST, FIST, { abduct: 0, oppose: 0.8, mcp: 0.4, ip: 0.2 }),
  Y: shape(FIST, FIST, FIST, STRAIGHT, T_OUT, [0, 0, 0, -0.35]),
  "1": shape(STRAIGHT, FIST, FIST, FIST, T_ACROSS),
  "3": shape(STRAIGHT, STRAIGHT, FIST, FIST, { abduct: 0.9, oppose: 0, mcp: 0, ip: 0 }, [0.2, -0.1, 0, 0]),
  "5": shape(STRAIGHT, STRAIGHT, STRAIGHT, STRAIGHT, { abduct: 0.9, oppose: 0, mcp: 0, ip: 0 }, SPREAD_5),
  claw_5: shape(CLAW, CLAW, CLAW, CLAW, { abduct: 0.8, oppose: 0.2, mcp: 0.3, ip: 0.4 }, SPREAD_5),
  flat_O: shape(FLAT_O, FLAT_O, FLAT_O, FLAT_O, { abduct: 0.2, oppose: 0.9, mcp: 0.3, ip: 0.2 }),
  bent_V: shape([0.2, 0.9, 0.7], [0.2, 0.9, 0.7], FIST, FIST, T_ACROSS, [0.25, -0.15, 0, 0]),
  bent_1: shape(BENT, FIST, FIST, FIST, T_ACROSS),
  closed_3: shape([0.45, 0.35, 0.2], [0.45, 0.35, 0.2], FIST, FIST, { abduct: 0.35, oppose: 0.7, mcp: 0.3, ip: 0.1 }),
  ILY: shape(STRAIGHT, FIST, FIST, STRAIGHT, T_OUT, [0.1, 0, 0, -0.3]),
  relaxed: shape([0.15, 0.2, 0.1], [0.18, 0.22, 0.1], [0.2, 0.25, 0.12], [0.22, 0.28, 0.14], { abduct: 0.3, oppose: 0.2, mcp: 0.1, ip: 0.1 }, [0.05, 0, -0.05, -0.1]),
};

/**
 * Palm-centre targets in body space: [lateral, up, forward] in metres.
 * Lateral is measured outward on the hand's own side, so one table serves both hands.
 */
export const LOCATIONS: Record<string, [number, number, number]> = {
  rest: [0.2, 0.93, 0.13],
  neutral: [0.1, 1.15, 0.32],
  neutral_high: [0.14, 1.36, 0.3],
  neutral_low: [0.08, 1.02, 0.3],
  center: [0, 1.2, 0.3],
  forward: [0.1, 1.2, 0.48],
  fingerspell: [0.16, 1.32, 0.32],
  head_top: [0.02, 1.78, 0.06],
  forehead: [0, 1.67, 0.14],
  temple: [0.09, 1.66, 0.1],
  eyes: [0.03, 1.62, 0.14],
  nose: [0, 1.58, 0.16],
  mouth: [0, 1.525, 0.15],
  chin: [0, 1.475, 0.14],
  cheek: [0.07, 1.56, 0.12],
  ear: [0.12, 1.59, 0.02],
  neck: [0, 1.43, 0.09],
  shoulder: [0.17, 1.4, 0.09],
  shoulder_opposite: [-0.17, 1.4, 0.09],
  chest: [0, 1.28, 0.145],
  chest_dominant: [0.08, 1.28, 0.145],
  stomach: [0, 1.08, 0.155],
  side: [0.3, 1.05, 0.08],
  waist: [0.05, 0.97, 0.17],
};

export const DIRECTION_NAMES = ["up", "down", "forward", "back", "in", "out"] as const;
