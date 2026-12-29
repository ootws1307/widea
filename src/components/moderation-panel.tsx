import Link from "next/link";
import { deleteForGood, keepIdea, putBack, takeDown } from "@/app/moderation/actions";
import { formatDate } from "@/lib/format";
import type { Idea } from "@/lib/ideas";
import { openReports } from "@/lib/moderation";
import { ConfirmButton } from "./confirm-button";
import { ReasonForm } from "./reason-form";
import { ReportList } from "./report-list";

/** What moderators see on an idea: its open reports and their options. */
export async function ModerationPanel({ idea }: { idea: Idea }) {
  const reports = await openReports(idea.id);

  return (
    <section
      aria-label="Moderation"
      className="mt-8 grid max-w-3xl gap-5 rounded-lg border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <h2 className="font-semibold">Moderation</h2>
        <Link href="/moderation" className="text-sm underline">
          All reports
        </Link>
      </div>
      {reports.length > 0 ? (
        <ReportList reports={reports} />
      ) : (
        <p className="text-sm text-muted">No open reports.</p>
      )}
      {idea.hidden ? (
        <>
          <p className="text-sm">
            Hidden on {formatDate(idea.hidden.at)}: {idea.hidden.reason}
            {idea.updatedAt > idea.hidden.at && (
              <strong className="block font-medium">The author has edited it since.</strong>
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <form action={putBack.bind(null, idea.slug)}>
              <button className="button">Put it back</button>
            </form>
            <ConfirmButton
              action={deleteForGood.bind(null, idea.slug)}
              label="Delete"
              confirmLabel="Delete for good"
            />
          </div>
        </>
      ) : (
        <>
          {reports.length > 0 && (
            <form action={keepIdea.bind(null, idea.slug)}>
              <button className="button">Keep it up and close the reports</button>
            </form>
          )}
          <ReasonForm
            action={takeDown.bind(null, idea.slug)}
            label="Hide this idea"
            hint={`Tell ${idea.author.name} why. They can still see, edit and delete it.`}
            button="Hide idea"
          />
        </>
      )}
    </section>
  );
}
