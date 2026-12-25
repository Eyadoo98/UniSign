import { featureDistance } from "./features";
import type { LetterTemplate } from "./templates";

export interface Candidate {
  letter: string;
  distance: number;
  template: LetterTemplate;
}

export interface Classification {
  candidates: Candidate[];
  /** Best letter when it is close enough and clearly ahead of the runner-up, else null. */
  accepted: Candidate | null;
  /** 0..1, how far the best match is inside the acceptance radius. */
  confidence: number;
}

export interface ClassifierOptions {
  /** Feature-space distance beyond which no letter is accepted. */
  maxDistance: number;
  /** Required ratio between the runner-up and best distance. */
  minMargin: number;
}

export const DEFAULT_CLASSIFIER: ClassifierOptions = { maxDistance: 2.0, minMargin: 1.06 };

export function classify(
  features: number[],
  templates: LetterTemplate[],
  options: ClassifierOptions = DEFAULT_CLASSIFIER,
): Classification {
  const candidates = templates
    .map((template) => ({ letter: template.letter, distance: featureDistance(features, template.features), template }))
    .sort((a, b) => a.distance - b.distance);
  const [best, second] = candidates;
  if (!best) return { candidates, accepted: null, confidence: 0 };
  const confidence = Math.max(0, 1 - best.distance / options.maxDistance);
  const clearWinner = !second || second.distance >= best.distance * options.minMargin;
  const accepted = best.distance <= options.maxDistance && clearWinner ? best : null;
  return { candidates: candidates.slice(0, 3), accepted, confidence };
}

export interface SpellerOptions {
  /** How long a letter must stay the accepted match before it is typed. */
  holdMs: number;
  /** Holding the same letter this much longer types it again (for double letters). */
  repeatMs: number;
  /** A word break is added when no hand is seen for this long after typing. */
  spaceAfterMs: number;
}

export const DEFAULT_SPELLER: SpellerOptions = { holdMs: 650, repeatMs: 1400, spaceAfterMs: 1200 };

export type SpellerEvent = { type: "letter"; letter: string } | { type: "space" };

/**
 * Turns noisy per-frame classifications into typed letters. Feed it one observation per
 * processed video frame; it returns the events to apply, plus progress for the UI.
 */
export class Speller {
  private candidate: string | null = null;
  private since = 0;
  private committed: string | null = null;
  private committedAt = 0;
  private lastHandAt = 0;
  private wordOpen = false;

  constructor(private options: SpellerOptions = DEFAULT_SPELLER) {}

  reset() {
    this.candidate = null;
    this.committed = null;
    this.wordOpen = false;
  }

  /** `letter` is the accepted letter this frame, null when unsure, undefined when no hand is visible. */
  observe(letter: string | null | undefined, now: number): { events: SpellerEvent[]; progress: number } {
    const events: SpellerEvent[] = [];

    if (letter === undefined) {
      this.candidate = null;
      this.committed = null;
      if (this.wordOpen && now - this.lastHandAt >= this.options.spaceAfterMs) {
        events.push({ type: "space" });
        this.wordOpen = false;
      }
      return { events, progress: 0 };
    }
    this.lastHandAt = now;

    if (letter !== this.candidate) {
      this.candidate = letter;
      this.since = now;
      if (letter !== null && letter !== this.committed) this.committed = null;
    }
    if (letter === null) return { events, progress: 0 };

    const held = now - this.since;
    if (this.committed === letter) {
      const extra = now - this.committedAt;
      if (extra >= this.options.repeatMs) {
        events.push({ type: "letter", letter });
        this.committedAt = now;
        return { events, progress: 1 };
      }
      return { events, progress: 0 };
    }

    if (held >= this.options.holdMs) {
      events.push({ type: "letter", letter });
      this.committed = letter;
      this.committedAt = now;
      this.wordOpen = true;
      return { events, progress: 1 };
    }
    return { events, progress: held / this.options.holdMs };
  }
}
