// Separability check for the fingerspelling templates: perturbs each letter's own pose and
// reports how often it is classified back correctly. Run with the backend up:
//   npx tsx scripts/check-recognition.mts
import * as THREE from "three";
import { evalSign } from "../src/avatar/engine";
import { ProceduralAvatar } from "../src/avatar/ProceduralAvatar";
import type { HandShape } from "../src/avatar/phonology";
import type { Sign } from "../src/lib/types";
import { classify, DEFAULT_CLASSIFIER } from "../src/recognition/classifier";
import { featureDistance, handFeatures } from "../src/recognition/features";
import { buildTemplates } from "../src/recognition/templates";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TRIALS = 200;
const jitter = (s: number) => (Math.random() * 2 - 1) * s;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function perturbShape(s: HandShape, amount: number): HandShape {
  const curl = (c: [number, number, number]) => c.map((v) => clamp01(v + jitter(amount))) as [number, number, number];
  return {
    index: curl(s.index), middle: curl(s.middle), ring: curl(s.ring), pinky: curl(s.pinky),
    spread: s.spread.map((v) => v + jitter(amount * 0.5)) as HandShape["spread"],
    thumb: {
      abduct: clamp01(s.thumb.abduct + jitter(amount)), oppose: clamp01(s.thumb.oppose + jitter(amount)),
      mcp: clamp01(s.thumb.mcp + jitter(amount)), ip: clamp01(s.thumb.ip + jitter(amount)),
    },
  };
}

const res = await fetch(`${API}/api/v1/signs?language=ase&category=fingerspelling&limit=100`);
const signs = ((await res.json()) as { items: Sign[] }).items;
const set = buildTemplates(signs);
console.log(`templates: ${set.templates.map((t) => t.letter).join("")}  motion: ${set.motionLetters.join("")}  missing: ${set.missingLetters.join("") || "-"}`);

const pairs: [string, number][] = [];
for (const a of set.templates) for (const b of set.templates) {
  if (a.letter < b.letter) pairs.push([`${a.letter}${b.letter}`, featureDistance(a.features, b.features)]);
}
console.log("closest template pairs:", pairs.sort((x, y) => x[1] - y[1]).slice(0, 8).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(" "));
const bestDistances: number[] = [];

const rig = new ProceduralAvatar();
for (const [label, shapeNoise, degrees, mm] of [["moderate", 0.08, 12, 2], ["heavy", 0.15, 20, 4]] as const) {
  let correct = 0, unsure = 0, total = 0;
  const confusions = new Map<string, number>();
  for (const sign of signs) {
    const t = set.templates.find((x) => x.signId === sign.id);
    if (!t || !sign.animation) continue;
    const pose = evalSign(sign.animation, 0, "right").right;
    for (let i = 0; i < TRIALS; i++) {
      const axis = new THREE.Vector3(jitter(1), jitter(1), jitter(1)).normalize();
      const quat = pose.quat.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(jitter(degrees))));
      const points = rig.sampleHandLandmarks("right", quat, perturbShape(pose.shape, shapeNoise))
        .map((p) => p.add(new THREE.Vector3(jitter(mm / 1000), jitter(mm / 1000), jitter(mm / 1000))));
      const c = classify(handFeatures(points), set.templates);
      total++;
      if (c.candidates[0].letter === t.letter) bestDistances.push(c.candidates[0].distance);
      if (!c.accepted) {
        unsure++;
        const [b, s] = c.candidates;
        const why = b.distance > DEFAULT_CLASSIFIER.maxDistance ? "far" : `margin(${s.letter})`;
        confusions.set(`${t.letter}?${why}`, (confusions.get(`${t.letter}?${why}`) ?? 0) + 1);
      }
      else if (c.accepted.letter === t.letter) correct++;
      else confusions.set(`${t.letter}->${c.accepted.letter}`, (confusions.get(`${t.letter}->${c.accepted.letter}`) ?? 0) + 1);
    }
  }
  const top = [...confusions].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k}:${v}`).join(" ");
  bestDistances.sort((a, b) => a - b);
  const q = (f: number) => bestDistances[Math.floor(f * (bestDistances.length - 1))].toFixed(2);
  console.log(`${label}: best-match distance p50 ${q(0.5)} p90 ${q(0.9)} p99 ${q(0.99)}`);
  bestDistances.length = 0;
  console.log(`${label}: correct ${(100 * correct / total).toFixed(1)}%  unsure ${(100 * unsure / total).toFixed(1)}%  wrong ${(100 * (total - correct - unsure) / total).toFixed(1)}%  top confusions: ${top || "-"}`);
}
rig.dispose();
