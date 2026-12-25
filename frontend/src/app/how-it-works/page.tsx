import type { Metadata } from "next";

import { Badge, ButtonLink, Card, Container, PageHeader, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  ["Receive input", "Text typed in the translator, or audio recorded in the browser or uploaded as a file."],
  ["Speech to text", "Audio goes to the configured speech provider (OpenAI Whisper or a local faster-whisper model). You can edit the transcript before translating."],
  ["Identify the language", "The source language is detected statistically, or you choose it. Low-confidence guesses are flagged instead of assumed silently."],
  ["Understand the sentence", "Text is normalized, split into sentences, tokenized and classified as a statement, WH-question or yes/no question."],
  ["Pick the sign language", "Each sign language has its own dictionary, the spoken language that dictionary is indexed by, and a grammar profile."],
  ["Apply sign grammar", "The grammar profile reorders and filters words. For ASL: drop articles and forms of “to be”, move time words first and WH-words last, and add facial grammar."],
  ["Match verified signs", "Words and multi-word phrases are matched against the dictionary. Rejected signs are never used, and verified signs win over drafts."],
  ["Handle gaps honestly", "Words without a sign are fingerspelled when the language has a manual alphabet in the dictionary, otherwise they are marked unsupported."],
  ["Retrieve animation data", "Each sign carries a phonological description: handshape, location, palm orientation, movement keyframes and non-manual markers."],
  ["Animate the avatar", "The browser solves arm inverse kinematics, finger joint angles and facial expressions frame by frame, with smooth transitions between signs."],
];

export default function HowItWorksPage() {
  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="How it works"
        title="From words to signs, step by step"
        description="Signova is a modular pipeline. Every stage can be replaced or extended, and every output says how much it can be trusted."
      />

      <ol className="relative space-y-4 border-l-2 border-brand-100 pl-6">
        {STEPS.map(([title, body], i) => (
          <li key={title} className="relative">
            <span className="absolute top-4 -left-[37px] flex size-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
              {i + 1}
            </span>
            <Card className="p-5">
              <h3 className="font-semibold text-navy-900">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{body}</p>
            </Card>
          </li>
        ))}
      </ol>

      <section className="mt-16 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-xl font-bold text-navy-900">What each status means</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div>
              <dt><StatusBadge status="verified" /></dt>
              <dd className="mt-1 text-slate-600">
                Approved by a qualified reviewer. A whole translation is only verified when a reviewer approved the sentence
                (translation memory), or when every sign is verified and the grammar rules themselves have been reviewed.
              </dd>
            </div>
            <div>
              <dt><StatusBadge status="unverified" /></dt>
              <dd className="mt-1 text-slate-600">
                A described sign that no qualified signer has approved yet. Shown with a warning, and hidden entirely in
                verified-only mode.
              </dd>
            </div>
            <div>
              <dt><StatusBadge status="fingerspelled" /></dt>
              <dd className="mt-1 text-slate-600">The word had no dictionary sign, so it is spelled letter by letter.</dd>
            </div>
            <div>
              <dt><StatusBadge status="unsupported" /></dt>
              <dd className="mt-1 text-slate-600">Signova cannot produce a reliable sign and tells you so instead of guessing.</dd>
            </div>
          </dl>
        </Card>
        <Card className="p-6">
          <h2 className="text-xl font-bold text-navy-900">The review loop</h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            <li>• New signs come from reviewers, licensed dataset imports (JSON) or SiGML/HamNoSys files.</li>
            <li>• Every imported sign starts as a draft or pending review, with its source and licence recorded.</li>
            <li>• Reviewers can&apos;t approve signs they created themselves. Editing a verified sign sends it back to review.</li>
            <li>• Users can share translations with reviewers, who correct the sign sequence and approve it.</li>
            <li>• Approved sentences become translation memory. They are reused, and count as verified once every sign in them is verified.</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone="blue">FastAPI · PostgreSQL</Badge>
            <Badge tone="purple">Next.js · React Three Fiber</Badge>
            <Badge tone="slate">Whisper-compatible speech</Badge>
          </div>
        </Card>
      </section>

      <div className="mt-12 flex justify-center">
        <ButtonLink href="/translate" size="lg">
          Try the translator
        </ButtonLink>
      </div>
    </Container>
  );
}
