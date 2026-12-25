import type { Metadata } from "next";

import { TranslatorWorkspace } from "@/components/translator/TranslatorWorkspace";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Sign Language Translator" };

export default function TranslatePage() {
  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="Translator"
        title="Text to sign language"
        description="Type or speak a message, choose a sign language and watch the avatar sign it. Each sign is labelled with its verification status."
      />
      <TranslatorWorkspace mode="text" />
    </Container>
  );
}
