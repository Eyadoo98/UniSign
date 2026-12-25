import type { Metadata } from "next";

import { SignCamera } from "@/components/camera/SignCamera";
import { Badge, Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Sign to Text (experimental)" };

export default function SignToTextPage() {
  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="Camera · experimental"
        title="Fingerspelling to text and speech"
        description="Turn on your camera and fingerspell. Each letter you hold steady is typed out, and finished words can be read aloud. Hand tracking runs entirely in your browser."
      >
        <Badge tone="amber">Experimental</Badge>
      </PageHeader>
      <SignCamera />
    </Container>
  );
}
