import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportList } from "@/components/report-list";
import { formatDate } from "@/lib/format";
import { blockedMembers, hiddenIdeas, openNoteReports, openReports } from "@/lib/moderation";
import { getMember } from "@/lib/session";

export const metadata: Metadata = { title: "Moderation", robots: { index: false } };

export default function ModerationPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Moderation />
    </Suspense>
  );
}

async function Moderation() {
  const member = await getMember();
  if (!member?.isModerator) notFound();
  const [reports, noteReports, hidden, blocked] = await Promise.all([
    openReports(),
    openNoteReports(),
    hiddenIdeas(),
    blockedMembers(),
  ]);

  return (
    <div className="grid max-w-3xl gap-12">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Moderation</h1>
        <p className="mt-2 text-muted">
          Open an idea or a note to read it and decide. To block a member, open their profile.
        </p>
      </div>
      <Section title="Reported ideas" empty="Nothing to look at.">
        {groupBy(reports, (report) => report.slug).map(([first, ...rest]) => (
          <li key={first.slug} className="py-5">
            <Link href={`/ideas/${first.slug}`} className="font-medium underline">
              {first.title}
            </Link>
            <div className="mt-3">
              <ReportList reports={[first, ...rest]} />
            </div>
          </li>
        ))}
      </Section>
      <Section title="Reported notes" empty="Nothing to look at.">
        {groupBy(noteReports, (report) => `${report.slug} ${report.author}`).map(
          ([first, ...rest]) => (
            <li key={`${first.slug} ${first.author}`} className="py-5">
              <Link
                href={`/ideas/${first.slug}#note-${first.author}`}
                className="font-medium underline"
              >
                {first.author} on {first.title}
              </Link>
              <p className="mt-1 break-words whitespace-pre-line text-muted">{first.text}</p>
              <div className="mt-3">
                <ReportList reports={[first, ...rest]} />
              </div>
            </li>
          ),
        )}
      </Section>
      <Section title="Hidden ideas" empty="No hidden ideas.">
        {hidden.map((idea) => (
          <li key={idea.slug} className="py-4 text-sm">
            <Link href={`/ideas/${idea.slug}`} className="text-base font-medium underline">
              {idea.title}
            </Link>
            <p className="mt-1">
              {idea.reason}{" "}
              <span className="text-muted">
                {idea.author}, hidden {formatDate(idea.hiddenAt!)}
              </span>
            </p>
            {idea.editedSince && <p className="mt-1 font-medium">Edited since. Worth another look.</p>}
          </li>
        ))}
      </Section>
      <Section title="Blocked members" empty="Nobody is blocked.">
        {blocked.map((member) => (
          <li key={member.username} className="py-4 text-sm">
            <Link href={`/members/${member.username}`} className="text-base font-medium underline">
              {member.username}
            </Link>
            <p className="mt-1">
              {member.reason}{" "}
              <span className="text-muted">Blocked {formatDate(member.createdAt)}</span>
            </p>
          </li>
        ))}
      </Section>
    </div>
  );
}

function Section(props: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{props.title}</h2>
      {props.children.length ? (
        <ul className="mt-2 divide-y divide-line border-y border-line">{props.children}</ul>
      ) : (
        <p className="mt-2 text-sm text-muted">{props.empty}</p>
      )}
    </section>
  );
}

/** Groups with the most reports come first. */
function groupBy<T>(reports: T[], key: (report: T) => string) {
  const groups = Map.groupBy(reports, key);
  return [...groups.values()].sort((a, b) => b.length - a.length);
}
