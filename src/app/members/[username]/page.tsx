import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { signOut } from "@/app/actions";
import { block, unblock } from "@/app/moderation/actions";
import { Avatar } from "@/components/avatar";
import { IdeaGrid } from "@/components/idea-grid";
import { Pager, parsePage } from "@/components/pager";
import { ReasonForm } from "@/components/reason-form";
import { Score } from "@/components/score";
import { formatDate } from "@/lib/format";
import { findIdeas } from "@/lib/ideas";
import { getProfile } from "@/lib/members";
import { countReportedIdeas } from "@/lib/moderation";
import { getMember } from "@/lib/session";

const PAGE_SIZE = 24;
const loadProfile = cache(async (username: string) => getProfile(username, await getMember()));

export async function generateMetadata({
  params,
}: PageProps<"/members/[username]">): Promise<Metadata> {
  const profile = await loadProfile((await params).username);
  return { title: profile ? `${profile.name} (${profile.username})` : "Not found" };
}

export default function MemberPage({ params, searchParams }: PageProps<"/members/[username]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading profile…</p>}>
      <Profile
        username={params.then(({ username }) => username)}
        page={searchParams.then(({ page }) => parsePage(page))}
      />
    </Suspense>
  );
}

async function Profile(props: { username: Promise<string>; page: Promise<number> }) {
  const [viewer, profile, page] = await Promise.all([
    getMember(),
    props.username.then(loadProfile),
    props.page,
  ]);
  if (!profile) notFound();

  const isOwn = viewer?.id === profile.id;
  const { ideas, hasMore } = await findIdeas({
    authorId: profile.id,
    viewer,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-5 gap-y-4 border-b border-line pb-8">
        <Avatar image={profile.image} size={72} />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{profile.name}</h1>
          <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
            <span>{profile.username}</span>
            <span>Joined {formatDate(profile.joinedAt)}</span>
            <span>
              {profile.ideas} {profile.ideas === 1 ? "idea" : "ideas"}
            </span>
            {profile.stats && (
              <span className="text-ink">
                <Score stats={profile.stats} />
              </span>
            )}
          </p>
        </div>
        {isOwn && (
          <div className="flex flex-wrap gap-3">
            {viewer.isModerator && (
              <Link href="/moderation" className="button">
                Moderation ({await countReportedIdeas()})
              </Link>
            )}
            <Link href="/settings/tokens" className="button">
              Tokens
            </Link>
            <form action={signOut}>
              <button className="button">Sign out</button>
            </form>
          </div>
        )}
      </header>
      {viewer?.isModerator && !isOwn && <MemberModeration profile={profile} />}
      <h2 className="sr-only">Ideas</h2>
      <div className="mt-8">
        {ideas.length ? (
          <IdeaGrid ideas={ideas} showAuthor={false} />
        ) : (
          <p className="text-muted">
            {isOwn ? "You have not shared an idea yet. " : "No ideas shared yet."}
            {isOwn && (
              <Link href="/ideas/new" className="text-ink underline">
                Share your first one
              </Link>
            )}
          </p>
        )}
      </div>
      <Pager
        page={page}
        hasMore={hasMore}
        href={(next) => `/members/${profile.username}${next > 1 ? `?page=${next}` : ""}`}
      />
    </>
  );
}

function MemberModeration({
  profile,
}: {
  profile: NonNullable<Awaited<ReturnType<typeof getProfile>>>;
}) {
  return (
    <details
      open={Boolean(profile.block)}
      className="mt-8 max-w-3xl rounded-lg border border-line bg-surface p-5"
    >
      <summary className="cursor-pointer font-semibold">Moderation</summary>
      <div className="mt-4">
        {profile.block ? (
          <form action={unblock.bind(null, profile.username)} className="grid gap-3 text-sm">
            <p>
              Blocked on {formatDate(profile.block.createdAt)}: {profile.block.reason}
            </p>
            <div>
              <button className="button">Unblock</button>
            </div>
          </form>
        ) : (
          <ReasonForm
            action={block.bind(null, profile.username)}
            label={`Block ${profile.name}`}
            hint="They are signed out and cannot come back, and their ideas and ratings disappear. Only moderators see the reason. You can undo this."
            button="Block member"
          />
        )}
      </div>
    </details>
  );
}
