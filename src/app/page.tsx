import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { IdeaGrid } from "@/components/idea-grid";
import { Pager, parsePage } from "@/components/pager";
import { findIdeas, popularTags, type Sort } from "@/lib/ideas";

const PAGE_SIZE = 24;

type Browse = { q?: string; tag?: string; sort?: Sort; page: number };

export default function HomePage({ searchParams }: PageProps<"/">) {
  const browse = searchParams.then(parseBrowse);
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
  const sort = text("sort");
  return {
    q: text("q"),
    tag: text("tag"),
    sort: sort === "new" || sort === "top" ? sort : undefined,
    page: parsePage(text("page")),
  };
}

function href(browse: Partial<Browse>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(browse)) {
    if (value && value !== 1) params.set(key, String(value));
  }
  return params.size ? `/?${params}` : "/";
}

function SearchForm({ q }: { q?: string }) {
  return (
    <Form action="/" role="search" className="mt-8 flex max-w-xl gap-2">
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        aria-label="Search ideas"
        placeholder="Navigation bar, game menu, empty state…"
        className="field min-h-12 px-4 text-base"
      />
      <button className="button button-primary min-h-12 px-5">Search</button>
    </Form>
  );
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

  const sort = browse.sort ?? (q ? "relevance" : "new");
  const sorts: [Sort, string][] = [
    ...(q ? ([["relevance", "Best match"]] as [Sort, string][]) : []),
    ["new", "Newest"],
    ["top", "Top rated"],
  ];
  const shownTags = tag && !tags.some((item) => item.tag === tag) ? [{ tag }, ...tags] : tags;

  return (
    <>
      <div className="mt-8 flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b border-line pb-5">
        <ul className="flex max-w-3xl flex-wrap gap-2" aria-label="Filter by tag">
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
        <nav aria-label="Sort" className="flex gap-4 text-sm">
          {sorts.map(([value, label]) => (
            <Link
              key={value}
              href={href({ q, tag, sort: value === "relevance" || (value === "new" && !q) ? undefined : value })}
              aria-current={value === sort || undefined}
              className="py-1 text-muted hover:text-ink aria-[current]:font-medium aria-[current]:text-ink aria-[current]:underline aria-[current]:underline-offset-4"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <h2 className="sr-only">Ideas</h2>
      <div className="mt-8">
        {ideas.length ? (
          <IdeaGrid ideas={ideas} />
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
