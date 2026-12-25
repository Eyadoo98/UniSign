import type { Metadata } from "next";

import { TranslatorWorkspace } from "@/components/translator/TranslatorWorkspace";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Voice Translator" };

export default function VoicePage() {
  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="Voice translator"
        title="Speech to sign language"
        description="Record with your microphone or upload an audio file. Check and edit the recognized transcript, then translate it into sign language."
      />
      <TranslatorWorkspace mode="voice" />
    </Container>
  );
}
