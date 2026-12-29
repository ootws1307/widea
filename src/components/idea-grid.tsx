import Link from "next/link";
import type { IdeaCard as Card } from "@/lib/ideas";
import type { RankBy } from "@/lib/metrics";
import { OUTCOMES } from "@/lib/outcomes";
import { DemoFrame } from "./demo-frame";
import { IdeaImage } from "./idea-image";
import { Score } from "./score";

export function IdeaGrid({
  ideas,
  showAuthor = true,
  scoreBy,
}: {
  ideas: Card[];
  showAuthor?: boolean;
  scoreBy?: RankBy;
}) {
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {ideas.map((idea) => (
        <li key={idea.slug}>
          <IdeaCard idea={idea} showAuthor={showAuthor} scoreBy={scoreBy} />
        </li>
      ))}
    </ul>
  );
}

function IdeaCard({
  idea,
  showAuthor,
  scoreBy,
}: {
  idea: Card;
  showAuthor: boolean;
  scoreBy?: RankBy;
}) {
  const hasPreview = idea.cover || idea.hasDemo;
  return (
    <article className="group relative">
      <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-line bg-surface group-hover:border-muted">
        <Preview idea={idea} />
      </div>
      <h3 className="mt-3 font-semibold text-pretty">
        <Link href={`/ideas/${idea.slug}`} className="after:absolute after:inset-0">
          {idea.title}
        </Link>
      </h3>
      {hasPreview && (
        <p className="mt-1 line-clamp-2 text-sm text-pretty text-muted">{idea.summary}</p>
      )}
      <p className="mt-2 flex flex-wrap gap-x-3 text-sm">
        {showAuthor && <span className="text-muted">{idea.author.username}</span>}
        <Score stats={idea.stats} by={scoreBy} />
        {idea.hasEvidence && <span className="text-muted">With evidence</span>}
        {(idea.outcome === "failed" || idea.outcome === "partly") && (
          <span className="font-medium">{OUTCOMES[idea.outcome]}</span>
        )}
        {idea.hidden && <span className="text-danger">Hidden by a moderator</span>}
      </p>
    </article>
  );
}

function Preview({ idea }: { idea: Card }) {
  if (idea.cover) {
    return (
      <IdeaImage
        image={idea.cover}
        alt=""
        sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
        className="absolute inset-0 size-full object-cover"
      />
    );
  }
  if (idea.hasDemo) {
    // Laid out at twice the size and scaled down, so it reads as a whole page.
    return (
      <DemoFrame
        slug={idea.slug}
        title={idea.title}
        className="pointer-events-none h-[200%] w-[200%] origin-top-left scale-50"
      />
    );
  }
  return (
    <p className="flex h-full items-center p-6 text-lg leading-snug text-pretty text-muted">
      <span className="line-clamp-5">{idea.summary}</span>
    </p>
  );
}
