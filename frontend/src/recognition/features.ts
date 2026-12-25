/**
 * Hand-pose features shared by the camera recogniser and the reference templates.
 *
 * Input is 21 keypoints in MediaPipe order, expressed in the avatar's world frame
 * (+X toward the viewer's right, +Y up, +Z toward the camera). Features are invariant to
 * position and hand size; orientation enters only through a few low-weighted terms so
 * that letters which share a handshape (U/H, K/P, G/Q) can still be told apart.
 */
import * as THREE from "three";

export type HandPoints = THREE.Vector3[];

export interface RawLandmark {
  x: number;
  y: number;
  z: number;
}

/**
 * Converts MediaPipe world landmarks (x right, y down, z away from the camera, in an
 * unmirrored image) to the avatar frame. A left hand is mirrored so it can be matched
 * against right-handed templates.
 */
export function fromMediaPipe(landmarks: RawLandmark[], leftHand: boolean): HandPoints {
  const sx = leftHand ? -1 : 1;
  return landmarks.map((p) => new THREE.Vector3(sx * p.x, -p.y, -p.z));
}

const FINGERS = [
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;

const angle = (a: THREE.Vector3, b: THREE.Vector3) => a.angleTo(b) / (Math.PI / 2);

export interface FeatureGroup {
  name: string;
  size: number;
  weight: number;
}

export const FEATURE_GROUPS: FeatureGroup[] = [
  { name: "finger joint flexion", size: 12, weight: 1.0 },
  { name: "thumb flexion", size: 2, weight: 0.7 },
  { name: "thumb tip in palm frame", size: 3, weight: 1.4 },
  { name: "fingertips in palm frame", size: 12, weight: 0.9 },
  { name: "thumb-to-fingertip distance", size: 4, weight: 1.4 },
  { name: "finger spread", size: 3, weight: 0.8 },
  { name: "hand orientation", size: 6, weight: 0.9 },
];

export const FEATURE_WEIGHTS: number[] = FEATURE_GROUPS.flatMap((g) => Array(g.size).fill(g.weight));

export function handFeatures(points: HandPoints): number[] {
  const p = points.map((v) => v.clone().sub(points[0]));
  const scale = p[9].length() || 1;
  p.forEach((v) => v.divideScalar(scale));

  const along = p[9].clone().normalize();
  const across = p[5].clone().sub(p[17]);
  across.addScaledVector(along, -across.dot(along)).normalize();
  const normal = new THREE.Vector3().crossVectors(across, along).normalize();
  const local = (v: THREE.Vector3) => [v.dot(across), v.dot(along), v.dot(normal)];

  const out: number[] = [];

  for (const [m, pip, dip, tip] of FINGERS) {
    const b0 = p[m];
    const b1 = p[pip].clone().sub(p[m]);
    const b2 = p[dip].clone().sub(p[pip]);
    const b3 = p[tip].clone().sub(p[dip]);
    out.push(angle(b0, b1), angle(b1, b2), angle(b2, b3));
  }

  const t1 = p[2].clone().sub(p[1]);
  const t2 = p[3].clone().sub(p[2]);
  const t3 = p[4].clone().sub(p[3]);
  out.push(angle(t1, t2), angle(t2, t3));

  out.push(...local(p[4]));

  for (const [, , , tip] of FINGERS) out.push(...local(p[tip]));

  for (const [, , , tip] of FINGERS) out.push(p[4].distanceTo(p[tip]));

  // Spread is only meaningful between extended fingers; a curled finger's in-plane
  // direction is close to zero length and would otherwise add noise.
  const spread = FINGERS.map(([m, pip]) => {
    const bone = p[pip].clone().sub(p[m]);
    const length = bone.length();
    bone.addScaledVector(normal, -bone.dot(normal));
    const extension = length > 1e-6 ? Math.max(0, bone.dot(along)) / length : 0;
    return { dir: bone.lengthSq() > 1e-8 ? bone.normalize() : along.clone(), extension };
  });
  for (let i = 0; i < 3; i++) {
    const a = spread[i];
    const b = spread[i + 1];
    out.push(angle(a.dir, b.dir) * Math.min(a.extension, b.extension));
  }

  out.push(along.x, along.y, along.z, normal.x, normal.y, normal.z);

  return out;
}

export function featureDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += FEATURE_WEIGHTS[i] * d * d;
  }
  return Math.sqrt(sum);
}
