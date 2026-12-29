import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DemoFrame } from "@/components/demo-frame";
import { getIdea } from "@/lib/ideas";
import { getMember } from "@/lib/session";

export const metadata: Metadata = { title: "Demo", robots: { index: false } };

/** The demo across the whole window, under a bar that says whose it is. */
export default function DemoPage({ params }: PageProps<"/ideas/[slug]/demo">) {
  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-paper">
      <Suspense>
        <Demo params={params} />
      </Suspense>
    </div>
  );
}

async function Demo({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const idea = await getIdea(slug, await getMember());
  if (!idea?.demoHtml) notFound();

  return (
    <>
      <div className="flex min-h-12 items-center gap-4 border-b border-line px-5 text-sm">
        <Link href={`/ideas/${slug}`} className="shrink-0 underline">
          Back to the idea
        </Link>
        <h1 className="truncate text-muted">
          Demo by {idea.author.name}: {idea.title}
        </h1>
      </div>
      <DemoFrame slug={slug} title={idea.title} interactive className="w-full flex-1" />
    </>
  );
}
