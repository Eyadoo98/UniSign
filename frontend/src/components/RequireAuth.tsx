"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { isReviewer, useAuth } from "@/lib/auth";
import type { User } from "@/lib/types";
import { Alert, ButtonLink, Container, Spinner } from "./ui";

export function RequireAuth({ reviewer = false, children }: { reviewer?: boolean; children: (user: User) => React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <Container className="py-16">
        <Spinner />
      </Container>
    );
  }
  if (reviewer && !isReviewer(user)) {
    return (
      <Container className="py-16">
        <Alert tone="warning" title="Reviewer access required">
          This area is for qualified sign-language reviewers. Ask an administrator to grant your account the reviewer role.
        </Alert>
        <ButtonLink href="/dashboard" variant="outline" className="mt-4">
          Back to dashboard
        </ButtonLink>
      </Container>
    );
  }
  return <>{children(user)}</>;
}
