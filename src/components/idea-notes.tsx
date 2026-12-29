import Link from "next/link";
import { keepNote, takeDownNote, takeDownRating } from "@/app/moderation/actions";
import { formatDate } from "@/lib/format";
import type { Idea } from "@/lib/ideas";
import { METRIC_TEXT, METRICS } from "@/lib/metrics";
import { notesReportedBy, openNoteReports } from "@/lib/moderation";
import { ratingNotes } from "@/lib/ratings";
import type { Viewer } from "@/lib/visibility";
import { Avatar } from "./avatar";
import { ConfirmButton } from "./confirm-button";
import { ReportForm } from "./report-form";
import { ReportList } from "./report-list";

/** What members wrote after trying an idea. Moderators also see the reports here. */
export async function IdeaNotes({ idea, viewer }: { idea: Idea; viewer: Viewer | null }) {
  const [notes, reported, reports] = await Promise.all([
    ratingNotes(idea.id),
    viewer ? notesReportedBy(viewer.id, idea.id) : new Set<string>(),
    viewer?.isModerator ? openNoteReports(idea.id) : [],
  ]);

  return (
    <section className="mt-12 border-t border-line pt-8">
      <h2 className="text-lg font-semibold">What happened when others tried it</h2>
      {notes.length === 0 && (
        <p className="mt-2 text-muted">Nobody has written about it yet. If you try it, be the first.</p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {notes.map((note) => (
          <li key={note.username} id={`note-${note.username}`} className="scroll-mt-6 py-5">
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
            {viewer?.isModerator ? (
              <NoteModeration
                slug={idea.slug}
                note={note}
                reports={reports.filter((report) => report.author === note.username)}
              />
            ) : (
              viewer &&
              viewer.id !== note.authorId &&
              !idea.hidden && (
                <NoteReport
                  slug={idea.slug}
                  note={note}
                  isReported={reported.has(note.authorId)}
                />
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Note = Awaited<ReturnType<typeof ratingNotes>>[number];

function NoteReport({ slug, note, isReported }: { slug: string; note: Note; isReported: boolean }) {
  if (isReported) {
    return (
      <p role="status" className="mt-3 text-sm text-muted">
        You reported this note. A moderator will look at it.
      </p>
    );
  }
  return (
    <details className="mt-3 text-sm">
      <summary
        aria-label={`Report the note by ${note.name}`}
        className="w-fit cursor-pointer text-muted hover:text-ink"
      >
        Report this note
      </summary>
      <ReportForm slug={slug} noteAuthor={note.username} />
    </details>
  );
}

function NoteModeration(props: {
  slug: string;
  note: Note;
  reports: Awaited<ReturnType<typeof openNoteReports>>;
}) {
  const { slug, note, reports } = props;
  return (
    <div className={reports.length ? "mt-4 rounded-lg border border-line bg-surface p-4" : "mt-3"}>
      {reports.length > 0 && (
        <div className="mb-4">
          <ReportList reports={reports} />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {reports.length > 0 && (
          <form action={keepNote.bind(null, slug, note.username)}>
            <button className="button">Keep it up and close the reports</button>
          </form>
        )}
        <ConfirmButton
          action={takeDownNote.bind(null, slug, note.username)}
          label="Remove note"
          accessibleLabel={`Remove the note by ${note.name}`}
          confirmLabel="Remove for good"
        />
        <ConfirmButton
          action={takeDownRating.bind(null, slug, note.username)}
          label="Remove note and scores"
          accessibleLabel={`Remove the note and scores by ${note.name}`}
          confirmLabel="Remove both for good"
        />
      </div>
    </div>
  );
}
