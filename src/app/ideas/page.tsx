import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IdeaGrid } from "@/components/idea-grid";
import { Pager, parsePage } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { findIdeas, popularTags } from "@/lib/ideas";
import { METRIC_TEXT, METRICS, type Sort, SORTS } from "@/lib/metrics";

export const metadata: Metadata = { title: "Ideas" };

const PAGE_SIZE = 24;

const SORT_LABELS: Record<Sort, string> = {
  relevance: "Best match",
  new: "Newest",
  top: "Top rated",
  creativity: METRIC_TEXT.creativity.label,
  practicality: METRIC_TEXT.practicality.label,
  result: METRIC_TEXT.result.label,
};

type Browse = { q?: string; tag?: string; sort?: Sort; page: number };

export default function IdeasPage({ searchParams }: PageProps<"/ideas">) {
  const browse = searchParams.then(parseBrowse);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Ideas</h1>
        <Link href="/members" className="text-sm underline hover:no-underline">
          Top members
        </Link>
      </div>
      <Suspense fallback={<SearchForm />}>
        {browse.then(({ q }) => (
          <SearchForm q={q} />
        ))}
      </Suspense>
      <Suspense fallback={<p className="mt-10 text-muted">Loading ideas…</p>}>
        <Results browse={browse} />
      </Suspense>
    </>
  );
}

function parseBrowse(params: Record<string, string | string[] | undefined>): Browse {
  const text = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  return {
    q: text("q"),
    tag: text("tag"),
    sort: SORTS.find((sort) => sort === text("sort")),
    page: parsePage(text("page")),
  };
}

function href(browse: Partial<Browse>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(browse)) {
    if (value && value !== 1) params.set(key, String(value));
  }
  return params.size ? `/ideas?${params}` : "/ideas";
}

async function Results({ browse: promise }: { browse: Promise<Browse> }) {
  const browse = await promise;
  const { q, tag, page } = browse;
  const [{ ideas, hasMore }, tags] = await Promise.all([
    findIdeas({
      q,
      tags: tag ? [tag] : [],
      sort: browse.sort,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    popularTags(16),
  ]);

  const usual: Sort = q ? "relevance" : "new";
  const sort = browse.sort ?? usual;
  const sorts = SORTS.filter((option) => q || option !== "relevance");
  const shownTags = tag && !tags.some((item) => item.tag === tag) ? [{ tag }, ...tags] : tags;

  return (
    <>
      <div className="mt-8 flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b border-line pb-5">
        <nav aria-label="Sort" className="flex flex-wrap gap-x-4 text-sm">
          {sorts.map((option) => (
            <Link
              key={option}
              href={href({ q, tag, sort: option === usual ? undefined : option })}
              aria-current={option === sort || undefined}
              className="py-1 text-muted hover:text-ink aria-[current]:font-medium aria-[current]:text-ink aria-[current]:underline aria-[current]:underline-offset-4"
            >
              {SORT_LABELS[option]}
            </Link>
          ))}
        </nav>
        {shownTags.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Filter by tag">
            {shownTags.map((item) => (
              <li key={item.tag}>
                <Link
                  href={href({ q, sort: browse.sort, tag: item.tag === tag ? undefined : item.tag })}
                  aria-current={item.tag === tag || undefined}
                  className="tag"
                >
                  {item.tag}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <h2 className="sr-only">Results</h2>
      <div className="mt-8">
        {ideas.length ? (
          <IdeaGrid ideas={ideas} scoreBy={METRICS.find((metric) => metric === sort)} />
        ) : (
          <p className="text-muted">
            {q || tag ? "Nothing matches yet. " : "No ideas have been shared yet. "}
            <Link href="/ideas/new" className="text-ink underline">
              Share the first one
            </Link>
            .
          </p>
        )}
      </div>
      <Pager page={page} hasMore={hasMore} href={(next) => href({ ...browse, page: next })} />
    </>
  );
}
