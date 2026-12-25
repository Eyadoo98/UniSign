export type VerificationStatus = "draft" | "pending_review" | "verified" | "rejected";
export type Role = "user" | "reviewer" | "admin";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  preferred_spoken_language: string;
  preferred_sign_language: string;
  playback_speed: number;
  created_at: string;
}

export interface SignLanguage {
  id: number;
  code: string;
  name: string;
  native_name: string;
  region: string;
  description: string;
  grammar_profile: string;
  gloss_language: string;
  fingerspelling: string;
  status: "active" | "in_development";
  sign_counts: Partial<Record<VerificationStatus, number>>;
}

export interface SpokenLanguage {
  code: string;
  name: string;
  native_name: string;
  rtl: boolean;
  speech: boolean;
}

export interface Keyframe {
  t: number;
  handshape: string;
  location: string;
  offset?: [number, number, number];
  palm: string;
  fingers: string;
  path?: "line" | "arc";
}

export interface SignAnimation {
  version: 1;
  duration_ms: number;
  repeat: number;
  dominant: { keyframes: Keyframe[] };
  non_dominant: { keyframes: Keyframe[] } | null;
  symmetric: boolean;
  nonmanual: { facial: string; head: string };
}

export interface PlaybackSign {
  id: number;
  gloss: string;
  meaning: string;
  category: string;
  verification_status: VerificationStatus;
  facial_expression: string;
  animation: SignAnimation | null;
  asset_url: string | null;
}

export interface NonManual {
  facial?: string;
  head?: string;
}

export interface Segment {
  index: number;
  kind: "sign" | "fingerspelling" | "unsupported";
  source_text: string;
  gloss: string;
  status: "verified" | "unverified" | "fingerspelled" | "unsupported";
  sign: PlaybackSign | null;
  letters: PlaybackSign[] | null;
  nonmanual: NonManual;
  sentence_index: number;
  reason: string | null;
}

export type TranslationStatus = "verified" | "partial" | "unsupported";

export interface TranslationResult {
  id: number | null;
  status: TranslationStatus;
  gloss: string;
  input_text: string;
  normalized_text: string;
  source_language: string;
  language_detection: { language: string; confidence: number; detected: boolean; assumed: boolean };
  sign_language: { code: string; name: string; status: string; lexicon_size: number };
  grammar_profile: { id: string; name: string; reviewed: boolean; description: string };
  include_unverified: boolean;
  machine_translation: { provider: string; target_language: string; text: string } | null;
  used_translation_memory: boolean;
  segments: Segment[];
  sentences: { index: number; type: string; nonmanual: NonManual }[];
  warnings: string[];
  notes: string[];
}

export interface Sign {
  id: number;
  sign_language_code: string;
  gloss: string;
  meaning: string;
  alternative_meanings: string[];
  category: string;
  handshape: string;
  hand_position: string;
  movement_description: string;
  facial_expression: string;
  animation: SignAnimation | null;
  animation_asset_id: number | null;
  asset_url: string | null;
  example_sentences: string[];
  verification_status: VerificationStatus;
  source: string;
  license: string;
  notes: string;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SignPage {
  items: Sign[];
  total: number;
  limit: number;
  offset: number;
}

export interface TranslationRecord {
  id: number;
  created_at: string;
  input_type: "text" | "audio";
  source_text: string;
  source_language: string;
  sign_language_code: string;
  status: string;
  gloss: string;
  review_status: string;
  reviewer_notes: string;
  corrected_sign_ids: number[] | null;
}

export interface Capabilities {
  speech_recognition: { available: boolean; provider: string };
  machine_translation: { available: boolean; provider: string };
  allow_unverified_signs: boolean;
  storage_backend: string;
}

export interface Transcript {
  text: string;
  language: string | null;
  duration_seconds: number | null;
  provider: string;
}

export interface Review {
  id: number;
  sign_id: number;
  reviewer_id: number;
  reviewer_name: string;
  decision: string;
  notes: string;
  created_at: string;
}

export interface ImportResult {
  created: string[];
  skipped: string[];
  errors: Record<string, unknown>[];
}
