import type { Metadata } from "next";

import { LibraryBrowser } from "@/components/library/LibraryBrowser";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Language Library" };

export default function LibraryPage() {
  return (
    <Container className="py-10">
      <PageHeader
        eyebrow="Language library"
        title="Sign languages and dictionaries"
        description="Each sign language is an independent language with its own vocabulary and grammar. Browse each dictionary, preview signs on the avatar and check each sign's verification status and source."
      />
      <LibraryBrowser />
    </Container>
  );
}
