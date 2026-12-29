import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { findIdeas } from "@/lib/ideas";
import { topMembers } from "@/lib/members";
import { METRIC_TEXT, METRICS, type RankBy } from "@/lib/metrics";

export const metadata: Metadata = { title: "Leaderboard" };

const TABS: [RankBy, string][] = [
  ["overall", "Overall"],
  ...METRICS.map((metric): [RankBy, string] => [metric, METRIC_TEXT[metric].label]),
];

export default function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Leaderboard</h1>
      <p className="mt-3 max-w-xl text-pretty text-muted">
        Ranked by the members who tried the ideas. Every idea starts at 3 and moves
        as ratings come in, so it takes more than one perfect score to lead.
      </p>
      <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          <h2 className="text-xl font-semibold">Ideas</h2>
          <Suspense fallback={<p className="mt-4 text-muted">Loading ideas…</p>}>
            <TopIdeas
              by={searchParams.then(({ by }) => TABS.find(([key]) => key === by)?.[0] ?? "overall")}
            />
          </Suspense>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Members</h2>
          <Suspense fallback={<p className="mt-4 text-muted">Loading members…</p>}>
            <TopMembers />
          </Suspense>
        </section>
      </div>
    </>
  );
}

async function TopIdeas({ by: promise }: { by: Promise<RankBy> }) {
  const by = await promise;
  const { ideas } = await findIdeas({ sort: "top", rankBy: by, ratedOnly: true, limit: 20 });

  return (
    <>
      <nav aria-label="Rank by" className="mt-4 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "overall" ? "/leaderboard" : `/leaderboard?by=${key}`}
            aria-current={key === by || undefined}
            className="tag"
          >
            {label}
          </Link>
        ))}
      </nav>
      {ideas.length === 0 && <p className="mt-6 text-muted">No idea has been rated yet.</p>}
      <ol className="mt-4 divide-y divide-line">
        {ideas.map((idea, index) => (
          <li key={idea.slug} className="relative flex items-baseline gap-4 py-4">
            <Rank value={index + 1} />
            <div className="min-w-0 flex-1">
              <h3 className="font-medium text-pretty">
                <Link href={`/ideas/${idea.slug}`} className="after:absolute after:inset-0 hover:underline">
                  {idea.title}
                </Link>
              </h3>
              <p className="mt-0.5 line-clamp-1 text-sm text-muted">
                {idea.author.username} · {idea.summary}
              </p>
            </div>
            <Result average={idea.stats![by]} count={idea.stats!.count} />
          </li>
        ))}
      </ol>
    </>
  );
}

async function TopMembers() {
  const members = await topMembers(20);
  if (!members.length) return <p className="mt-6 text-muted">Nobody is here yet.</p>;

  return (
    <ol className="mt-2 divide-y divide-line">
      {members.map((member, index) => (
        <li key={member.username} className="relative flex items-center gap-4 py-3.5">
          <Rank value={index + 1} />
          <Avatar image={member.image} size={32} />
          <div className="min-w-0 flex-1">
            <Link
              href={`/members/${member.username}`}
              className="block truncate font-medium after:absolute after:inset-0 hover:underline"
            >
              {member.name}
            </Link>
            <span className="text-sm text-muted">
              {member.ideas} rated {member.ideas === 1 ? "idea" : "ideas"}
            </span>
          </div>
          <Result average={member.overall} count={member.ratings} />
        </li>
      ))}
    </ol>
  );
}

function Rank({ value }: { value: number }) {
  return <span className="w-6 shrink-0 text-right text-muted tabular-nums">{value}</span>;
}

function Result({ average, count }: { average: number; count: number }) {
  return (
    <span className="text-right text-sm">
      <span className="block text-base font-semibold tabular-nums">{average.toFixed(1)}</span>
      <span className="text-muted">
        {count} {count === 1 ? "rating" : "ratings"}
      </span>
    </span>
  );
}
