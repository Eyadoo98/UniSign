/**
 * Reference poses for camera fingerspelling recognition, generated from the same sign
 * records the avatar performs. Nothing here is hand-tuned per letter: if a letter's
 * animation data is corrected in the review console, its template changes with it.
 */
import { evalSign } from "@/avatar/engine";
import { ProceduralAvatar } from "@/avatar/ProceduralAvatar";
import type { Sign } from "@/lib/types";
import { handFeatures, type HandPoints } from "./features";

export interface LetterTemplate {
  letter: string;
  signId: number;
  gloss: string;
  verified: boolean;
  features: number[];
  points: HandPoints;
}

export interface TemplateSet {
  templates: LetterTemplate[];
  /** Letters that need movement (for example ASL J and Z) and cannot be read from one frame. */
  motionLetters: string[];
  /** Letters with no animation data at all. */
  missingLetters: string[];
}

function isStatic(sign: Sign): boolean {
  const anim = sign.animation;
  if (!anim || anim.non_dominant || anim.symmetric) return false;
  const [first, ...rest] = anim.dominant.keyframes;
  const key = (k: typeof first) =>
    [k.handshape, k.palm, k.fingers, ...(k.offset ?? [0, 0, 0]).map((n) => n.toFixed(3))].join("|");
  return rest.every((k) => key(k) === key(first));
}

export function buildTemplates(signs: Sign[]): TemplateSet {
  const rig = new ProceduralAvatar();
  const templates: LetterTemplate[] = [];
  const motionLetters: string[] = [];
  const missingLetters: string[] = [];
  try {
    for (const sign of signs) {
      const letter = sign.meaning.trim().toUpperCase();
      if (!sign.animation) missingLetters.push(letter);
      else if (!isStatic(sign)) motionLetters.push(letter);
      else {
        const pose = evalSign(sign.animation, 0, "right").right;
        const points = rig.sampleHandLandmarks("right", pose.quat, pose.shape);
        templates.push({
          letter,
          signId: sign.id,
          gloss: sign.gloss,
          verified: sign.verification_status === "verified",
          features: handFeatures(points),
          points,
        });
      }
    }
  } finally {
    rig.dispose();
  }
  const byLetter = (a: string, b: string) => a.localeCompare(b);
  templates.sort((a, b) => byLetter(a.letter, b.letter));
  return { templates, motionLetters: motionLetters.sort(byLetter), missingLetters: missingLetters.sort(byLetter) };
}
