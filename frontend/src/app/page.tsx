import {
  AudioLines,
  BadgeCheck,
  Building2,
  Camera,
  Globe2,
  GraduationCap,
  Hand,
  Keyboard,
  MessagesSquare,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";

import { HeroAvatar } from "@/components/HeroAvatar";
import { Badge, ButtonLink, Card, Container } from "@/components/ui";

const FEATURES = [
  { icon: Keyboard, title: "Text to sign", body: "Type any sentence, choose a sign language and watch the avatar sign it with adjustable speed." },
  { icon: AudioLines, title: "Voice to sign", body: "Record or upload speech, review the transcript, then translate. Uses Whisper-class recognition when configured." },
  { icon: Hand, title: "Articulated 3D avatar", body: "Full finger articulation, arm IK, facial grammar and head movement, driven by handshape, location and movement data." },
  { icon: Globe2, title: "Many sign languages", body: "ASL, BSL, International Sign and several Arabic-region sign languages, each with its own dictionary and grammar." },
  { icon: BadgeCheck, title: "Verification first", body: "Every sign is labelled verified, unverified draft, fingerspelled or unsupported. Nothing is made up to fill gaps." },
  { icon: ShieldCheck, title: "Expert review", body: "Qualified signers review, correct and approve signs and whole sentences in a dedicated console." },
];

const ROADMAP = [
  { icon: Camera, title: "Full sign recognition", body: "The camera reads static fingerspelling today (experimental). Whole signs, movement and facial grammar are next." },
  { icon: MessagesSquare, title: "Real-time conversation", body: "Two-way chat between signers and non-signers." },
  { icon: Video, title: "Video call interpreter", body: "An AI avatar inside video calls." },
  { icon: GraduationCap, title: "Lessons & vocabulary", body: "Learning paths and a personal sign library." },
  { icon: Users, title: "Custom avatars", body: "Design your own signing avatar beyond the three built-in looks." },
  { icon: Building2, title: "API & enterprise", body: "For schools, hospitals and public services." },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(104,69,245,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(92,200,245,0.16),transparent_50%)]" />
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <Badge tone="purple" className="mb-5">
              AI sign language translation
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-navy-900 sm:text-5xl lg:text-6xl">
              Breaking barriers.
              <br />
              <span className="text-brand-gradient">Connecting everyone.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              Signova AI turns text and speech into sign language performed by a 3D avatar. Deaf and hard-of-hearing people
              and those who don&apos;t sign can understand each other, and you can see how far to trust every translation.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/translate" size="lg">
                Start translating
              </ButtonLink>
              <ButtonLink href="/voice" size="lg" variant="outline">
                Try voice input
              </ButtonLink>
              <ButtonLink href="/sign-to-text" size="lg" variant="ghost">
                <Camera className="size-4" /> Fingerspell to text (beta)
              </ButtonLink>
            </div>
            <p className="mt-6 text-sm text-slate-500">
              Sign languages are complete languages with their own grammar. Signova never presents an unreviewed sign as
              verified.
            </p>
          </div>
          <HeroAvatar />
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-navy-900">Built for real communication</h2>
            <p className="mt-3 text-slate-600">A complete pipeline from words to signs, built to grow with verified datasets.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <Card key={title} className="p-6 transition-shadow hover:shadow-md">
                <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="size-5" />
                </div>
                <h3 className="font-semibold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="bg-brand-gradient grid gap-10 overflow-hidden rounded-3xl p-8 text-white md:p-12 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Honest by design</h2>
              <p className="mt-4 leading-relaxed text-white/85">
                Machine sign language translation is hard, and good datasets are scarce. Instead of hiding that, Signova shows
                you exactly what it knows and what it doesn&apos;t.
              </p>
              <ButtonLink href="/how-it-works" variant="outline" className="mt-6 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                See how it works
              </ButtonLink>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ["Verified", "Approved by qualified reviewers, signs and sentence structure alike."],
                ["Partially supported", "Contains drafts, fingerspelling or rule-generated grammar."],
                ["Fingerspelled", "No dictionary sign; spelled with the manual alphabet."],
                ["Unsupported", "Signova has no reliable sign and says so."],
              ].map(([term, desc]) => (
                <div key={term} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                  <dt className="font-semibold">{term}</dt>
                  <dd className="mt-1 text-sm text-white/80">{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <Badge tone="slate" className="mb-3">
                Roadmap: not yet available
              </Badge>
              <h2 className="text-3xl font-bold tracking-tight text-navy-900">Where Signova is heading</h2>
              <p className="mt-3 max-w-2xl text-slate-600">
                The architecture is prepared for these capabilities. They are planned, not operational.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROADMAP.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-4 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-5">
                <Icon className="size-5 shrink-0 text-slate-400" />
                <div>
                  <p className="font-medium text-navy-800">{title}</p>
                  <p className="mt-1 text-sm text-slate-500">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <Card className="flex flex-col items-center gap-5 p-10 text-center">
            <h2 className="text-2xl font-bold text-navy-900 md:text-3xl">Are you a Deaf signer, interpreter or linguist?</h2>
            <p className="max-w-2xl text-slate-600">
              Signova&apos;s dictionaries grow through expert review. Create an account and ask an administrator for reviewer
              access to approve signs in your sign language.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink href="/register">Create an account</ButtonLink>
              <ButtonLink href="/library" variant="outline">
                Browse the library
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    </>
  );
}
