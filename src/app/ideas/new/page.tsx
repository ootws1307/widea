import type { Metadata } from "next";
import { Suspense } from "react";
import { IdeaForm } from "@/components/idea-form";
import { SignInButton } from "@/components/sign-in-button";
import { getMember } from "@/lib/session";

export const metadata: Metadata = { title: "Share an idea" };

export default function NewIdeaPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Share an idea</h1>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <NewIdea />
      </Suspense>
    </>
  );
}

async function NewIdea() {
  if (await getMember()) return <IdeaForm />;
  return (
    <div className="mt-6">
      <p className="mb-4">Sign in to share your ideas under your own name.</p>
      <SignInButton returnTo="/ideas/new" />
    </div>
  );
}
