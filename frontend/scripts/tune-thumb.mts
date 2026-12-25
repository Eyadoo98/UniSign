// Fits the thumb opposition mapping against target thumb-tip positions (palm frame units).
import * as THREE from "three";
import { ProceduralAvatar } from "../src/avatar/ProceduralAvatar";
import { HANDSHAPES } from "../src/avatar/phonology";

const rig = new ProceduralAvatar();
const hand = (rig as unknown as { arms: { right: { hand: { thumb: THREE.Group[]; mirror: number } } } }).arms.right.hand;
const q = new THREE.Quaternion();

type K = { kz: number; kx: number; ky: number; mz: number; ipx: number; mx: number };

function tip(name: string, k: K | null) {
  const shape = HANDSHAPES[name];
  let pts = rig.sampleHandLandmarks("right", q, shape);
  if (k) {
    const t = shape.thumb;
    const [root, mcp, ip] = hand.thumb;
    root.rotation.set(t.oppose * k.kx, hand.mirror * t.oppose * k.ky, hand.mirror * (-(0.35 + 1.2 * t.abduct) + t.oppose * k.kz));
    mcp.rotation.set(t.mcp * k.mx, 0, hand.mirror * t.mcp * k.mz);
    ip.rotation.set(t.ip * k.ipx, 0, 0);
    root.parent!.updateMatrixWorld(true);
    const at = (o: THREE.Object3D, y = 0) => o.localToWorld(new THREE.Vector3(0, y, 0));
    pts = [...pts];
    pts[1] = at(root); pts[2] = at(mcp); pts[3] = at(ip); pts[4] = at(ip, 0.026);
  }
  const p = pts.map((v) => v.clone().sub(pts[0]));
  const s = p[9].length();
  p.forEach((v) => v.divideScalar(s));
  const along = p[9].clone().normalize();
  const across = p[5].clone().sub(p[17]);
  across.addScaledVector(along, -across.dot(along)).normalize();
  const normal = new THREE.Vector3().crossVectors(across, along);
  const local = (v: THREE.Vector3) => new THREE.Vector3(v.dot(across), v.dot(along), v.dot(normal));
  return { tip: local(p[4]), indexTip: local(p[8]), middleTip: local(p[12]), ringPip: local(p[14]) };
}

const base = tip("O", null);
const targets: Record<string, THREE.Vector3> = {
  S: new THREE.Vector3(0.04, 0.94, 0.34),
  V: new THREE.Vector3(-0.21, 0.94, 0.42),
  U: new THREE.Vector3(-0.21, 0.94, 0.42),
  D: new THREE.Vector3(-0.06, 1.01, 0.51),
  B: new THREE.Vector3(-0.05, 0.55, 0.22),
  E: new THREE.Vector3(-0.05, 0.7, 0.32),
  O: base.indexTip,
};

const fmt = (v: THREE.Vector3) => `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;
const cost = (k: K) => Object.entries(targets).reduce((sum, [n, t]) => sum + tip(n, k).tip.distanceToSquared(t), 0);

const current: K = { kz: 0.75, kx: 1.0, ky: 0, mz: 0.45, ipx: 1.2, mx: 1.0 };
console.log("current cost", cost(current).toFixed(3));
for (const n of Object.keys(targets)) console.log(`  ${n}: now ${fmt(tip(n, null).tip)} target ${fmt(targets[n])}`);

let best = current;
let bestCost = cost(current);
const ranges: Record<keyof K, [number, number]> = { kz: [0, 2.2], kx: [0, 1.6], ky: [-1.8, 1.8], mz: [-1, 1.2], ipx: [0, 1.6], mx: [0, 1.6] };
for (let round = 0; round < 6; round++) {
  for (const key of Object.keys(ranges) as (keyof K)[]) {
    const [lo, hi] = ranges[key];
    for (let i = 0; i <= 40; i++) {
      const k = { ...best, [key]: lo + ((hi - lo) * i) / 40 };
      const c = cost(k);
      if (c < bestCost) { bestCost = c; best = k; }
    }
  }
}
console.log("best cost", bestCost.toFixed(3), JSON.stringify(Object.fromEntries(Object.entries(best).map(([a, b]) => [a, +b.toFixed(3)]))));
for (const n of [...Object.keys(targets), "A", "C", "F", "K", "M", "N", "T", "X", "W", "flat_O", "relaxed"]) {
  console.log(`  ${n}: fit ${fmt(tip(n, best).tip)}${targets[n] ? ` target ${fmt(targets[n])}` : ""}  (indexTip ${fmt(tip(n, best).indexTip)})`);
}
rig.dispose();
