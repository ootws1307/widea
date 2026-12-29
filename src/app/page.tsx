import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { IdeaGrid } from "@/components/idea-grid";
import { SearchForm } from "@/components/search-form";
import { findIdeas } from "@/lib/ideas";

const PRINCIPLES = [
  [
    "Trying beats reading",
    "An idea proves itself when someone else builds it. If you used one, write down how it went. That helps the next person more than another idea would.",
  ],
  [
    "Written for strangers",
    "Say what makes it work and when to choose it, so that someone who has never seen your project can tell whether it fits theirs.",
  ],
  [
    "More than one answer",
    "Similar ideas stand side by side, with where they were tried and how they turned out. You decide which one suits your case.",
  ],
  [
    "Failures count",
    "What did not work, or only half worked, spares others the same detour. Share it and say so.",
  ],
  [
    "True somewhere, not everywhere",
    "Stack, versions, scale and limits belong with an idea. What works in one project today may not work in another, or next year.",
  ],
];

export default function HomePage() {
  return (
    <>
      <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Ideas for making it better, not just making it work
      </h1>
      <p className="mt-4 max-w-xl text-pretty text-muted">
        From a livelier game menu to an export that needs a tenth of the memory,
        shared by the people who came up with them. Browse here, or let your AI agent{" "}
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
      <section className="mt-16 border-t border-line pt-10">
        <h2 className="text-xl font-semibold">What makes an idea useful here</h2>
        <dl className="mt-6 grid gap-6">
          {PRINCIPLES.map(([name, meaning]) => (
            <div key={name} className="grid gap-x-10 gap-y-1 sm:grid-cols-[15rem_minmax(0,1fr)]">
              <dt className="font-semibold">{name}</dt>
              <dd className="max-w-xl text-pretty text-muted">{meaning}</dd>
            </div>
          ))}
        </dl>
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
