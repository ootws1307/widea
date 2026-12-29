import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IdeaForm } from "@/components/idea-form";
import { getIdea } from "@/lib/ideas";
import { getMember } from "@/lib/session";

export const metadata: Metadata = { title: "Edit idea" };

export default function EditIdeaPage({ params }: PageProps<"/ideas/[slug]/edit">) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Edit idea</h1>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <EditIdea params={params} />
      </Suspense>
    </>
  );
}

async function EditIdea({ params }: { params: Promise<{ slug: string }> }) {
  const member = await getMember();
  const idea = await getIdea((await params).slug, member);
  if (!member || idea?.authorId !== member.id) notFound();

  const { slug, title, summary, body, tags, context, outcome, evidence, demoHtml, images } = idea;
  return (
    <IdeaForm
      idea={{ slug, title, summary, body, tags, context, outcome, evidence, demoHtml, images }}
    />
  );
}
