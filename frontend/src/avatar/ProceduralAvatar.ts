/**
 * A procedurally built, fully articulated humanoid used until a Blender-authored GLB
 * avatar is available. It implements the same `update(frame)` contract a GLB rig
 * adapter would: hands are driven by two-bone arm IK, fingers by per-joint flexion,
 * and the face by blended expression parameters.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { AvatarFrame, HandPose, Side } from "./engine";
import { AVATAR_LOOKS, type AvatarLook } from "./looks";
import type { FingerCurl, HandShape } from "./phonology";

const UPPER_ARM = 0.285;
const FOREARM = 0.255;
const PALM_TO_WRIST = 0.045;
const SHOULDER_Y = 1.415;
const SHOULDER_X = 0.19;

const MAX_FLEX: FingerCurl = [1.57, 1.75, 1.2];
const UP = new THREE.Vector3(0, 1, 0);

interface Expression {
  browRaise: number;
  browFurrow: number;
  mouthCurve: number;
  mouthOpen: number;
  cheekPuff: number;
  purse: number;
  eyeOpen: number;
}

const EXPRESSIONS: Record<string, Expression> = {
  neutral: { browRaise: 0, browFurrow: 0, mouthCurve: 0.15, mouthOpen: 0, cheekPuff: 0, purse: 0, eyeOpen: 1 },
  raised_brows: { browRaise: 1, browFurrow: 0, mouthCurve: 0, mouthOpen: 0, cheekPuff: 0, purse: 0, eyeOpen: 1.15 },
  furrowed_brows: { browRaise: -0.4, browFurrow: 1, mouthCurve: -0.1, mouthOpen: 0, cheekPuff: 0, purse: 0, eyeOpen: 0.8 },
  smile: { browRaise: 0.2, browFurrow: 0, mouthCurve: 1, mouthOpen: 0, cheekPuff: 0.2, purse: 0, eyeOpen: 0.85 },
  frown: { browRaise: -0.2, browFurrow: 0.6, mouthCurve: -0.8, mouthOpen: 0, cheekPuff: 0, purse: 0, eyeOpen: 0.9 },
  puffed_cheeks: { browRaise: 0, browFurrow: 0, mouthCurve: 0, mouthOpen: 0, cheekPuff: 1, purse: 0.4, eyeOpen: 1 },
  pursed_lips: { browRaise: 0, browFurrow: 0, mouthCurve: 0, mouthOpen: 0, cheekPuff: 0, purse: 1, eyeOpen: 1 },
  mouth_open: { browRaise: 0.3, browFurrow: 0, mouthCurve: 0, mouthOpen: 1, cheekPuff: 0, purse: 0, eyeOpen: 1.1 },
  squint: { browRaise: -0.2, browFurrow: 0.5, mouthCurve: 0, mouthOpen: 0, cheekPuff: 0, purse: 0, eyeOpen: 0.4 },
};

interface FingerRig {
  joints: [THREE.Group, THREE.Group, THREE.Group];
  tipLength: number;
}

const THUMB_TIP_LENGTH = 0.026;

interface HandRig {
  root: THREE.Group;
  fingers: FingerRig[];
  thumb: [THREE.Group, THREE.Group, THREE.Group];
  mirror: number;
}

interface ArmRig {
  shoulder: THREE.Vector3;
  upper: THREE.Mesh;
  fore: THREE.Mesh;
  elbow: THREE.Mesh;
  wrist: THREE.Mesh;
  hand: HandRig;
}

function material(color: string, roughness = 0.65) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function capsule(radius: number, length: number, mat: THREE.Material) {
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.001, length - radius * 2), 6, 12);
  geo.translate(0, length / 2, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export class ProceduralAvatar {
  readonly group = new THREE.Group();
  private arms: Record<Side, ArmRig>;
  private head = new THREE.Group();
  private torso!: THREE.Mesh;
  private brows: THREE.Mesh[] = [];
  private eyes: THREE.Group[] = [];
  private cheeks: THREE.Mesh[] = [];
  private mouthLine!: THREE.Mesh;
  private mouthOpen!: THREE.Mesh;
  private mouthRing!: THREE.Mesh;
  private expression: Expression = { ...EXPRESSIONS.neutral };
  private headRot = new THREE.Euler();
  private clock = 0;

  private readonly look: AvatarLook;
  private readonly feminine: boolean;
  private skin: THREE.MeshStandardMaterial;
  private shirt: THREE.MeshStandardMaterial;
  private hair: THREE.MeshStandardMaterial;

  constructor(look: AvatarLook = AVATAR_LOOKS[0]) {
    this.look = look;
    this.feminine = look.body === "feminine";
    this.skin = material(look.skin, 0.55);
    this.shirt = material(look.shirt, 0.8);
    this.hair = material(look.hair, 0.9);
    this.buildBody();
    this.buildHead();
    this.arms = { right: this.buildArm("right"), left: this.buildArm("left") };
  }

  private buildBody() {
    const profile = (
      this.feminine
        ? [
            [0.0, 0.86], [0.152, 0.875], [0.158, 0.95], [0.122, 1.07], [0.138, 1.18],
            [0.162, 1.27], [0.166, 1.35], [0.142, 1.425], [0.065, 1.452], [0.0, 1.458],
          ]
        : [
            [0.0, 0.86], [0.14, 0.875], [0.15, 0.95], [0.135, 1.06], [0.15, 1.2],
            [0.165, 1.31], [0.17, 1.38], [0.14, 1.43], [0.07, 1.455], [0.0, 1.46],
          ]
    ).map(([r, y]) => new THREE.Vector2(r, y));
    this.torso = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), this.shirt);
    this.torso.scale.set(1.08, 1, this.feminine ? 0.64 : 0.6);
    this.torso.castShadow = true;
    this.group.add(this.torso);

    const shoulderRadius = this.feminine ? 0.043 : 0.047;
    for (const x of [-SHOULDER_X, SHOULDER_X]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(shoulderRadius, 20, 16), this.shirt);
      shoulder.position.set(x * 0.97, SHOULDER_Y - 0.005, 0);
      shoulder.castShadow = true;
      this.group.add(shoulder);
    }

    const neck = capsule(this.feminine ? 0.041 : 0.047, 0.12, this.skin);
    neck.position.set(0, 1.42, -0.005);
    this.group.add(neck);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 24), this.shirt);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.455, 0);
    collar.scale.set(1, 0.8, 1);
    this.group.add(collar);

    const pants = material(this.look.pants, 0.85);
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), pants);
    hips.scale.set(1, 0.55, 0.65);
    hips.position.y = 0.88;
    this.group.add(hips);
    for (const x of [-0.085, 0.085]) {
      const leg = capsule(0.07, 0.86, pants);
      leg.position.set(x, 0.02, 0);
      this.group.add(leg);
    }
  }

  private buildHead() {
    this.head.position.set(0, 1.5, 0);
    this.group.add(this.head);
    const at = (mesh: THREE.Object3D, x: number, y: number, z: number) => {
      mesh.position.set(x, y - 1.5, z);
      this.head.add(mesh);
      return mesh;
    };

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 40, 32), this.skin);
    skull.scale.set(0.9, 1.12, 1);
    skull.castShadow = true;
    at(skull, 0, 1.6, 0);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 24), this.skin);
    jaw.scale.set(this.feminine ? 0.88 : 0.95, this.feminine ? 0.76 : 0.8, this.feminine ? 0.96 : 1);
    at(jaw, 0, 1.53, 0.022);

    this.buildHair(at);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), this.skin);
      ear.scale.set(0.5, 1, 0.8);
      at(ear, side * 0.091, 1.6, -0.005);

      if (this.look.earrings) {
        const earring = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 12, 10), new THREE.MeshStandardMaterial({ color: "#d9b44a", roughness: 0.25, metalness: 0.8 }));
        at(earring, side * 0.094, 1.572, 0.0);
      }

      const eye = new THREE.Group();
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 16, 12), material("#f8f8f6", 0.3));
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 12, 10), material(this.look.iris, 0.3));
      iris.position.z = 0.0085;
      eye.add(white, iris);
      if (this.feminine) {
        const lashes = new THREE.Mesh(new THREE.TorusGeometry(0.0128, 0.0013, 6, 16, Math.PI), material("#1a1210", 0.8));
        lashes.rotation.x = -0.5;
        lashes.position.z = 0.002;
        eye.add(lashes);
      }
      at(eye, side * 0.034, 1.615, 0.086);
      this.eyes.push(eye);

      const brow = new THREE.Mesh(
        new RoundedBoxGeometry(this.feminine ? 0.03 : 0.032, this.feminine ? 0.0042 : 0.006, 0.007, 2, this.feminine ? 0.002 : 0.003),
        this.hair,
      );
      at(brow, side * 0.035, 1.643, 0.094);
      brow.userData.side = side;
      this.brows.push(brow);

      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), this.skin);
      at(cheek, side * 0.042, 1.56, 0.046);
      this.cheeks.push(cheek);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(this.feminine ? 0.012 : 0.014, 16, 12), this.skin);
    nose.scale.set(0.9, 1.3, 1.1);
    at(nose, 0, 1.585, 0.098);

    if (this.look.glasses) this.buildGlasses(at);

    const lip = material(this.look.lips, 0.5);
    this.mouthLine = new THREE.Mesh(new THREE.TorusGeometry(0.018, this.feminine ? 0.0042 : 0.0034, 8, 24, Math.PI), lip);
    at(this.mouthLine, 0, 1.545, 0.093);
    this.mouthOpen = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), material("#3a1414", 0.6));
    at(this.mouthOpen, 0, 1.543, 0.088);
    this.mouthRing = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0035, 8, 20), lip);
    at(this.mouthRing, 0, 1.545, 0.096);
  }

  private buildHair(at: (mesh: THREE.Object3D, x: number, y: number, z: number) => THREE.Object3D) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), this.hair);
    cap.castShadow = true;

    switch (this.look.hairStyle) {
      case "short":
        cap.scale.set(0.92, 1.1, 1.04);
        cap.rotation.x = -0.35;
        at(cap, 0, 1.615, -0.008);
        break;

      case "long": {
        cap.scale.set(0.95, 1.12, 1.06);
        cap.rotation.x = -0.3;
        at(cap, 0, 1.612, -0.006);
        const back = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), this.hair);
        back.scale.set(1.08, 1.6, 0.7);
        back.castShadow = true;
        at(back, 0, 1.53, -0.045);
        for (const side of [-1, 1]) {
          const lock = capsule(0.03, 0.25, this.hair);
          lock.rotation.z = side * 0.06;
          at(lock, side * 0.083, 1.4, 0.0);
        }
        break;
      }

      case "curly": {
        cap.scale.set(0.98, 1.12, 1.08);
        cap.rotation.x = -0.32;
        at(cap, 0, 1.618, -0.01);
        const curl = new THREE.SphereGeometry(0.03, 14, 10);
        const rings: [number, number][] = [[0.3, 11], [0.75, 9], [1.15, 5]];
        for (const [elevation, count] of rings) {
          for (let i = 0; i < count; i++) {
            const azimuth = (i / count) * Math.PI * 2 + elevation;
            if (Math.cos(azimuth) > 0.45 && elevation < 0.5) continue;
            const r = 0.1;
            const puff = new THREE.Mesh(curl, this.hair);
            at(
              puff,
              Math.sin(azimuth) * Math.cos(elevation) * r * 0.98,
              1.63 + Math.sin(elevation) * r * 1.05,
              -0.012 + Math.cos(azimuth) * Math.cos(elevation) * r * 1.02,
            );
          }
        }
        break;
      }
    }
  }

  private buildGlasses(at: (mesh: THREE.Object3D, x: number, y: number, z: number) => THREE.Object3D) {
    const frame = new THREE.MeshStandardMaterial({ color: "#1d1d24", roughness: 0.35, metalness: 0.4 });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0175, 0.0019, 8, 28), frame);
      rim.scale.set(1.1, 0.88, 1);
      at(rim, side * 0.034, 1.614, 0.101);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.0025, 0.1), frame);
      at(arm, side * 0.0545, 1.617, 0.052);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.03, 8), frame);
    bridge.rotation.z = Math.PI / 2;
    at(bridge, 0, 1.618, 0.101);
  }

  private buildHand(side: Side): HandRig {
    const mirror = side === "right" ? 1 : -1;
    const root = new THREE.Group();

    const thickness = this.feminine ? 0.88 : 1;
    const palm = new THREE.Mesh(new RoundedBoxGeometry(this.feminine ? 0.07 : 0.074, 0.088, 0.026 * thickness, 3, 0.011 * thickness), this.skin);
    palm.position.set(0, 0.046, 0);
    palm.castShadow = true;
    root.add(palm);

    const specs: { x: number; y: number; lengths: [number, number, number]; r: number }[] = [
      { x: 0.026, y: 0.088, lengths: [0.041, 0.025, 0.021], r: 0.0088 },
      { x: 0.0085, y: 0.091, lengths: [0.045, 0.028, 0.022], r: 0.009 },
      { x: -0.0095, y: 0.088, lengths: [0.042, 0.027, 0.021], r: 0.0085 },
      { x: -0.026, y: 0.082, lengths: [0.033, 0.021, 0.019], r: 0.0076 },
    ];
    const fingers: FingerRig[] = specs.map((spec) => {
      const joints: THREE.Group[] = [];
      let parent: THREE.Object3D = root;
      let y = 0;
      spec.lengths.forEach((len, i) => {
        const joint = new THREE.Group();
        if (i === 0) joint.position.set(spec.x * mirror, spec.y, 0);
        else joint.position.set(0, y, 0);
        joint.add(capsule(spec.r * thickness * (1 - i * 0.08), len + spec.r * 0.6, this.skin));
        parent.add(joint);
        joints.push(joint);
        parent = joint;
        y = len;
      });
      return { joints: joints as FingerRig["joints"], tipLength: spec.lengths[2] };
    });

    const thumbRoot = new THREE.Group();
    thumbRoot.position.set(0.03 * mirror, 0.014, 0.006);
    thumbRoot.rotation.order = "ZXY";
    thumbRoot.add(capsule(0.0125, 0.046, this.skin));
    root.add(thumbRoot);
    const thumbMcp = new THREE.Group();
    thumbMcp.position.y = 0.042;
    thumbMcp.add(capsule(0.0105, 0.033, this.skin));
    thumbRoot.add(thumbMcp);
    const thumbIp = new THREE.Group();
    thumbIp.position.y = 0.03;
    thumbIp.add(capsule(0.0095, THUMB_TIP_LENGTH, this.skin));
    thumbMcp.add(thumbIp);

    this.group.add(root);
    return { root, fingers, thumb: [thumbRoot, thumbMcp, thumbIp], mirror };
  }

  private buildArm(side: Side): ArmRig {
    const x = side === "right" ? -SHOULDER_X : SHOULDER_X;
    const k = this.feminine ? 0.88 : 1;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.034 * k, 0.031 * k, UPPER_ARM, 18), this.shirt);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * k, 0.024 * k, FOREARM, 18), this.shirt);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.031 * k, 16, 12), this.shirt);
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), this.skin);
    wrist.scale.set(1, 0.8, 0.75);
    for (const m of [upper, fore, elbow, wrist]) {
      m.castShadow = true;
      this.group.add(m);
    }
    return { shoulder: new THREE.Vector3(x, SHOULDER_Y, 0), upper, fore, elbow, wrist, hand: this.buildHand(side) };
  }

  private applyShape(hand: HandRig, shape: HandShape) {
    const curls = [shape.index, shape.middle, shape.ring, shape.pinky];
    hand.fingers.forEach((finger, f) => {
      finger.joints.forEach((joint, j) => {
        joint.rotation.set(curls[f][j] * MAX_FLEX[j], 0, j === 0 ? -shape.spread[f] * hand.mirror : 0);
      });
    });
    const t = shape.thumb;
    const [root, mcp, ip] = hand.thumb;
    // Opposition rolls the thumb about its own axis (y) so that MCP/IP flexion curls it across
    // the palm instead of straight out toward the viewer. Constants were fitted to thumb-tip
    // positions measured from photos of real S, V and D handshapes (scripts/tune-thumb.mts).
    root.rotation.set(t.oppose * 0.28, hand.mirror * t.oppose * -0.72, hand.mirror * (-(0.35 + 1.2 * t.abduct) + t.oppose * 0.275));
    mcp.rotation.set(t.mcp * 1.36, 0, hand.mirror * t.mcp * 0.925);
    ip.rotation.set(t.ip * 1.6, 0, 0);
  }

  private placeSegment(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
    const dir = to.clone().sub(from);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  }

  private solveArm(arm: ArmRig, pose: HandPose, side: Side) {
    const fingerAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.quat);
    const wristTarget = pose.target.clone().addScaledVector(fingerAxis, -PALM_TO_WRIST);

    const toTarget = wristTarget.clone().sub(arm.shoulder);
    const reach = THREE.MathUtils.clamp(toTarget.length(), Math.abs(UPPER_ARM - FOREARM) + 0.01, UPPER_ARM + FOREARM - 0.002);
    const dir = toTarget.normalize();
    const wrist = arm.shoulder.clone().addScaledVector(dir, reach);

    const cosA = (UPPER_ARM ** 2 + reach ** 2 - FOREARM ** 2) / (2 * UPPER_ARM * reach);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const outward = side === "right" ? -1 : 1;
    const pole = new THREE.Vector3(outward * 0.3, -1, -0.15);
    const perp = pole.addScaledVector(dir, -pole.dot(dir));
    if (perp.lengthSq() < 1e-6) perp.set(0, -1, 0);
    perp.normalize();
    const elbow = arm.shoulder.clone().addScaledVector(dir, UPPER_ARM * cosA).addScaledVector(perp, UPPER_ARM * sinA);

    this.placeSegment(arm.upper, arm.shoulder, elbow);
    this.placeSegment(arm.fore, elbow, wrist);
    arm.elbow.position.copy(elbow);
    arm.wrist.position.copy(wrist);
    arm.wrist.quaternion.copy(pose.quat);
    arm.hand.root.position.copy(wrist);
    arm.hand.root.quaternion.copy(pose.quat);
    this.applyShape(arm.hand, pose.shape);
  }

  private updateFace(facial: string, dt: number) {
    const target = EXPRESSIONS[facial] ?? EXPRESSIONS.neutral;
    const e = this.expression;
    (Object.keys(e) as (keyof Expression)[]).forEach((k) => {
      e[k] = damp(e[k], target[k], 9, dt);
    });

    this.brows.forEach((brow) => {
      const side = brow.userData.side as number;
      brow.position.y = 1.643 - 1.5 + e.browRaise * 0.009 - e.browFurrow * 0.003;
      brow.position.x = side * (0.035 - e.browFurrow * 0.004);
      brow.rotation.z = side * (e.browFurrow * 0.32 - e.browRaise * 0.12);
    });

    const blinkPhase = this.clock % 4.2;
    const blink = blinkPhase < 0.12 ? 0.1 : 1;
    this.eyes.forEach((eye) => eye.scale.set(1, Math.max(0.1, e.eyeOpen * blink), 1));
    this.cheeks.forEach((cheek) => cheek.scale.setScalar(1 + e.cheekPuff * 0.45));

    const curve = e.mouthCurve;
    const height = 0.12 + Math.abs(curve) * 0.7;
    this.mouthLine.rotation.z = curve >= 0 ? Math.PI : 0;
    this.mouthLine.scale.set(1 - e.purse * 0.7, height, 1);
    this.mouthLine.position.y = 1.545 - 1.5 + (curve >= 0 ? 0.018 * height * 0.5 : -0.018 * height * 0.5);
    this.mouthLine.visible = e.purse < 0.6;
    this.mouthOpen.scale.set(1.2, Math.max(0.01, e.mouthOpen) * 0.9, 0.5);
    this.mouthOpen.visible = e.mouthOpen > 0.05;
    this.mouthRing.scale.setScalar(Math.max(0.01, e.purse));
    this.mouthRing.visible = e.purse > 0.1;
  }

  private updateHead(head: string, t: number, dt: number) {
    let x = 0;
    let y = 0;
    let z = 0;
    switch (head) {
      case "nod": x = 0.11 * Math.sin(t * Math.PI * 2 * 2.2); break;
      case "shake": y = 0.2 * Math.sin(t * Math.PI * 2 * 2.4); break;
      case "tilt_forward": x = 0.12; break;
      case "tilt_back": x = -0.1; break;
      case "tilt_side": z = 0.12; break;
    }
    x += Math.sin(this.clock * 0.7) * 0.015;
    y += Math.sin(this.clock * 0.43) * 0.02;
    this.headRot.set(damp(this.headRot.x, x, 14, dt), damp(this.headRot.y, y, 14, dt), damp(this.headRot.z, z, 10, dt));
    this.head.rotation.copy(this.headRot);
  }

  /**
   * World positions of the 21 hand keypoints for a given orientation and handshape, in
   * MediaPipe order: wrist, thumb CMC/MCP/IP/tip, then MCP/PIP/DIP/tip for each finger.
   */
  sampleHandLandmarks(side: Side, quat: THREE.Quaternion, shape: HandShape): THREE.Vector3[] {
    const hand = this.arms[side].hand;
    hand.root.position.set(0, 0, 0);
    hand.root.quaternion.copy(quat);
    this.applyShape(hand, shape);
    hand.root.updateMatrixWorld(true);
    const at = (obj: THREE.Object3D, y = 0) => obj.localToWorld(new THREE.Vector3(0, y, 0));
    const [cmc, mcp, ip] = hand.thumb;
    const points = [at(hand.root), at(cmc), at(mcp), at(ip), at(ip, THUMB_TIP_LENGTH)];
    for (const finger of hand.fingers) {
      const [a, b, c] = finger.joints;
      points.push(at(a), at(b), at(c), at(c, finger.tipLength));
    }
    return points;
  }

  update(frame: AvatarFrame, dt: number) {
    this.clock += dt;
    this.solveArm(this.arms.right, frame.right, "right");
    this.solveArm(this.arms.left, frame.left, "left");
    this.updateFace(frame.facial, dt);
    this.updateHead(frame.head, frame.headTime, dt);
    this.torso.scale.y = 1 + Math.sin(this.clock * 1.6) * 0.004;
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => m.dispose());
      }
    });
  }
}
