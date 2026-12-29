import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { IdeaGrid } from "@/components/idea-grid";
import { SearchForm } from "@/components/search-form";
import { findIdeas } from "@/lib/ideas";

export default function HomePage() {
  return (
    <>
      <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Ideas for making it better, not just making it work
      </h1>
      <p className="mt-4 max-w-xl text-pretty text-muted">
        Design and solution ideas, shared by the people who came up with them.
        Browse here, or let your AI agent{" "}
        <Link href="/skills" className="underline hover:text-ink">
          find the ones that fit what you are building
        </Link>
        .
      </p>
      <SearchForm />
      <section className="mt-14">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold">New ideas</h2>
          <Link href="/ideas" className="text-sm underline hover:no-underline">
            See all ideas
          </Link>
        </div>
        <Suspense fallback={<p className="mt-6 text-muted">Loading ideas…</p>}>
          <NewIdeas />
        </Suspense>
      </section>
    </>
  );
}

async function NewIdeas() {
  await connection();
  const { ideas } = await findIdeas({ sort: "new", limit: 6 });
  return (
    <div className="mt-6">
      {ideas.length ? (
        <IdeaGrid ideas={ideas} />
      ) : (
        <p className="text-muted">
          No ideas have been shared yet.{" "}
          <Link href="/ideas/new" className="text-ink underline">
            Share the first one
          </Link>
          .
        </p>
      )}
    </div>
  );
}
