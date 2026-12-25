import { Accessibility, HeartHandshake, Lock, Scale } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink, Card, Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "About us" };

const PRINCIPLES = [
  {
    icon: HeartHandshake,
    title: "Deaf-led quality",
    body: "Signs are only verified by qualified signers. The software provides the tooling, and the community provides the authority.",
  },
  {
    icon: Scale,
    title: "Honesty over coverage",
    body: "An honest “we can't translate this” beats a confident wrong answer. Gaps are shown, never papered over.",
  },
  {
    icon: Accessibility,
    title: "Accessible by default",
    body: "Keyboard navigation, screen-reader labels, reduced-motion support and adjustable signing speed throughout.",
  },
  {
    icon: Lock,
    title: "Privacy-respecting",
    body: "History is saved only for signed-in users and can be deleted. Reviewers only see sentences users explicitly share.",
  },
];

export default function AboutPage() {
  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="About Signova"
        title="Technology that respects sign languages"
        description="More than 70 million Deaf people worldwide use over 300 sign languages. Signova AI aims to make everyday communication with non-signers easier without pretending to replace human interpreters."
      />
      <div className="grid gap-5 md:grid-cols-2">
        {PRINCIPLES.map(({ icon: Icon, title, body }) => (
          <Card key={title} className="flex gap-4 p-6">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Icon className="size-5" />
            </div>
            <div>
              <h2 className="font-semibold text-navy-900">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{body}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-10 p-8">
        <h2 className="text-xl font-bold text-navy-900">Where Signova stands today</h2>
        <div className="mt-4 grid gap-6 text-sm leading-relaxed text-slate-600 md:grid-cols-2">
          <p>
            The platform is complete end to end: text and speech input, sign-language-specific grammar, a dictionary with
            review workflow, dataset import, and an articulated 3D avatar. The starter ASL dictionary is a small set of draft
            signs awaiting expert review, and the other sign languages have empty dictionaries until qualified contributors add
            to them.
          </p>
          <p>
            Our next steps are partnerships with Deaf organizations and licensed sign-language datasets, a Blender-authored
            avatar with motion-captured signing, and research into sign recognition for two-way conversation.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/register">Join as a contributor</ButtonLink>
          <ButtonLink href="/how-it-works" variant="outline">
            How it works
          </ButtonLink>
        </div>
      </Card>
    </Container>
  );
}
