import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { takeDownNote } from "@/app/moderation/actions";
import { Avatar } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import { DemoFrame } from "@/components/demo-frame";
import { IdeaImage } from "@/components/idea-image";
import { MetricBars } from "@/components/metric-bars";
import { ModerationPanel } from "@/components/moderation-panel";
import { RatingForm } from "@/components/rating-form";
import { ReportForm } from "@/components/report-form";
import { Score } from "@/components/score";
import { SignInButton } from "@/components/sign-in-button";
import { TagList } from "@/components/tag-list";
import { formatDate } from "@/lib/format";
import { getIdea, type Idea, similarIdeas } from "@/lib/ideas";
import { METRIC_TEXT, METRICS } from "@/lib/metrics";
import { hasOpenReport } from "@/lib/moderation";
import { OUTCOMES } from "@/lib/outcomes";
import { getRating, ratingNotes } from "@/lib/ratings";
import { getMember } from "@/lib/session";
import { removeIdea } from "../actions";

const loadIdea = cache(async (slug: string) => getIdea(slug, await getMember()));

export async function generateMetadata({
  params,
}: PageProps<"/ideas/[slug]">): Promise<Metadata> {
  const idea = await loadIdea((await params).slug);
  return idea ? { title: idea.title, description: idea.summary } : { title: "Not found" };
}

export default function IdeaPage({ params }: PageProps<"/ideas/[slug]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading idea…</p>}>
      <IdeaDetails params={params} />
    </Suspense>
  );
}

async function IdeaDetails({ params }: { params: Promise<{ slug: string }> }) {
  const [member, idea] = await Promise.all([getMember(), loadIdea((await params).slug)]);
  if (!idea) notFound();

  return (
    <article>
      <header className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{idea.title}</h1>
        <p className="mt-3 text-lg text-pretty text-muted">{idea.summary}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
          <Link
            href={`/members/${idea.author.username}`}
            className="flex items-center gap-2 font-medium hover:underline"
          >
            <Avatar image={idea.author.image} size={28} />
            {idea.author.name}
          </Link>
          <span className="text-muted">{formatDate(idea.createdAt)}</span>
          <Score stats={idea.stats} />
          {member?.id === idea.authorId && <AuthorTools slug={idea.slug} />}
        </div>
      </header>
      {member?.id === idea.authorId && idea.hidden && <HiddenNotice reason={idea.hidden.reason} />}
      {member?.isModerator && <ModerationPanel idea={idea} />}
      {idea.demoHtml && <Demo idea={idea} />}
      <Images idea={idea} />
      <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="max-w-2xl">
          <dl className="mb-8 grid gap-4 rounded-lg border border-line bg-surface p-5">
            {idea.context && (
              <div>
                <dt className="font-semibold">Context</dt>
                <dd className="mt-1 break-words whitespace-pre-line">{idea.context}</dd>
              </div>
            )}
            <div>
              <dt className="font-semibold">How it turned out for {idea.author.name}</dt>
              <dd className="mt-1">{OUTCOMES[idea.outcome]}</dd>
            </div>
          </dl>
          <MemberText>{idea.body}</MemberText>
          {idea.evidence && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">Evidence</h2>
              <p className="mt-1 mb-3 text-sm text-muted">
                Reported by {idea.author.name}, not checked by widea.space.
              </p>
              <MemberText>{idea.evidence}</MemberText>
            </section>
          )}
          <div className="mt-8">
            <TagList tags={idea.tags} />
          </div>
          <Notes idea={idea} moderates={member?.isModerator} />
        </div>
        <div>
          <Ratings idea={idea} memberId={member?.id} />
          {member?.id !== idea.authorId && !idea.hidden && (
            <Report idea={idea} memberId={member?.id} />
          )}
        </div>
      </div>
      <Similar idea={idea} />
    </article>
  );
}

async function Notes({ idea, moderates }: { idea: Idea; moderates?: boolean }) {
  const notes = await ratingNotes(idea.id);
  return (
    <section className="mt-12 border-t border-line pt-8">
      <h2 className="text-lg font-semibold">What happened when others tried it</h2>
      {notes.length === 0 && (
        <p className="mt-2 text-muted">Nobody has written about it yet. If you try it, be the first.</p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {notes.map((note) => (
          <li key={note.username} className="py-5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <Link
                href={`/members/${note.username}`}
                className="flex items-center gap-2 font-medium hover:underline"
              >
                <Avatar image={note.image} size={24} />
                {note.name}
              </Link>
              <span className="text-muted">{formatDate(note.date)}</span>
            </p>
            <p className="mt-2 break-words whitespace-pre-line">{note.note}</p>
            <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted">
              {METRICS.map((metric) => (
                <span key={metric}>
                  {METRIC_TEXT[metric].label} {note[metric]}
                </span>
              ))}
            </p>
            {moderates && (
              <div className="mt-3">
                <ConfirmButton
                  action={takeDownNote.bind(null, idea.slug, note.username)}
                  label="Remove note"
                  accessibleLabel={`Remove the note by ${note.name}`}
                  confirmLabel="Remove for good"
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Rival approaches next to each other, with what tells them apart. */
async function Similar({ idea }: { idea: Idea }) {
  const others = await similarIdeas(idea);
  if (!others.length) return null;
  return (
    <section className="mt-14 border-t border-line pt-8">
      <h2 className="text-lg font-semibold">Compare with similar ideas</h2>
      <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((other) => (
          <li
            key={other.slug}
            className="relative flex flex-col rounded-lg border border-line p-5 hover:border-muted"
          >
            <h3 className="font-semibold text-pretty">
              <Link href={`/ideas/${other.slug}`} className="after:absolute after:inset-0">
                {other.title}
              </Link>
            </h3>
            <p className="mt-1.5 line-clamp-3 text-sm text-pretty text-muted">{other.summary}</p>
            <dl className="mt-auto grid gap-2 pt-4 text-sm">
              {other.context && (
                <div>
                  <dt className="font-medium">Context</dt>
                  <dd className="line-clamp-2 text-muted">{other.context}</dd>
                </div>
              )}
              <div>
                <dt className="font-medium">For its author</dt>
                <dd className="text-muted">
                  {OUTCOMES[other.outcome]}
                  {other.hasEvidence && ", with evidence"}
                </dd>
              </div>
              <div>
                <dt className="font-medium">For others</dt>
                <dd>
                  <Score stats={other.stats} />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Ratings({ idea, memberId }: { idea: Idea; memberId?: string }) {
  return (
    <aside aria-label="Ratings">
      <h2 className="text-lg font-semibold">Ratings</h2>
      <p className="mt-1 text-sm">
        <Score stats={idea.stats} />
      </p>
      {idea.stats && (
        <div className="mt-4">
          <MetricBars stats={idea.stats} />
        </div>
      )}
      {memberId !== idea.authorId && (
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="mb-4 font-semibold">Tried it? Say how it went</h3>
          {memberId ? (
            <RatingForm slug={idea.slug} current={await getRating(idea.id, memberId)} />
          ) : (
            <SignInButton returnTo={`/ideas/${idea.slug}`}>Sign in to rate</SignInButton>
          )}
        </div>
      )}
    </aside>
  );
}

async function Report({ idea, memberId }: { idea: Idea; memberId?: string }) {
  if (memberId && (await hasOpenReport(idea.id, memberId))) {
    return (
      <p role="status" className="mt-8 border-t border-line pt-6 text-sm text-muted">
        You reported this idea. A moderator will look at it.
      </p>
    );
  }
  return (
    <details className="mt-8 border-t border-line pt-6 text-sm">
      <summary className="cursor-pointer text-muted hover:text-ink">Report this idea</summary>
      {memberId ? (
        <ReportForm slug={idea.slug} />
      ) : (
        <div className="mt-4">
          <SignInButton returnTo={`/ideas/${idea.slug}`}>Sign in to report</SignInButton>
        </div>
      )}
    </details>
  );
}

function HiddenNotice({ reason }: { reason: string }) {
  return (
    <div className="mt-8 max-w-3xl rounded-lg border border-danger p-5 text-sm">
      <p className="font-medium">A moderator hid this idea. Other members no longer see it.</p>
      <p className="mt-1">Reason: {reason}</p>
      <p className="mt-1 text-muted">
        If you can fix it, edit the idea. Moderators see that it changed and look again.
      </p>
    </div>
  );
}

function AuthorTools({ slug }: { slug: string }) {
  return (
    <div className="flex items-center gap-2">
      <Link href={`/ideas/${slug}/edit`} className="button">
        Edit
      </Link>
      <ConfirmButton
        action={removeIdea.bind(null, slug)}
        label="Delete"
        confirmLabel="Delete for good"
      />
    </div>
  );
}

function Demo({ idea }: { idea: Idea }) {
  return (
    <section className="mt-8" aria-label="Live demo">
      <DemoFrame
        slug={idea.slug}
        title={idea.title}
        interactive
        className="h-[min(34rem,75vh)] w-full rounded-lg border border-line"
      />
      <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm text-muted">
        Live demo by {idea.author.name}, running in a sandbox
        <Link href={`/ideas/${idea.slug}/demo`} className="underline hover:text-ink">
          Open full size
        </Link>
      </p>
    </section>
  );
}

function Images({ idea }: { idea: Idea }) {
  if (!idea.images.length) return null;
  const single = idea.images.length === 1;
  return (
    <div className={`mt-8 grid items-start gap-5 ${single ? "" : "sm:grid-cols-2"}`}>
      {idea.images.map((image, index) => (
        <a key={image.id} href={`/images/${image.id}`} target="_blank">
          <IdeaImage
            image={image}
            alt={`${idea.title}, image ${index + 1} of ${idea.images.length}`}
            sizes={single ? "(min-width: 1152px) 1112px, 100vw" : "(min-width: 640px) 50vw, 100vw"}
            className="h-auto max-w-full rounded-lg border border-line"
          />
        </a>
      ))}
    </div>
  );
}

function MemberText({ children }: { children: string }) {
  return (
    <div className="prose">
      <Markdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        components={{ a: MemberLink, table: MemberTable }}
      >
        {children}
      </Markdown>
    </div>
  );
}

/** Scrolls on its own when it is wider than the screen. */
function MemberTable({ children }: { children?: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  );
}

function MemberLink({ href, children }: { href?: string; children?: React.ReactNode }) {
  return (
    <a href={href} rel="nofollow ugc noopener" target="_blank">
      {children}
    </a>
  );
}
