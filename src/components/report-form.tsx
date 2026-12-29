"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { sendReport } from "@/app/ideas/actions";
import { LIMITS } from "@/lib/limits";
import { REPORT_REASONS } from "@/lib/report-reasons";

/** Reports an idea, or with `noteAuthor` that member's note on it. */
export function ReportForm({ slug, noteAuthor = null }: { slug: string; noteAuthor?: string | null }) {
  const [state, action, pending] = useActionState(sendReport.bind(null, slug, noteAuthor), {});

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => action(form));
      }}
      className="mt-4 grid gap-4"
    >
      <fieldset>
        <legend className="font-medium">What is wrong with it?</legend>
        <div className="mt-2 grid gap-2">
          {Object.entries(REPORT_REASONS).map(([reason, label]) => (
            <label key={reason} className="flex cursor-pointer items-baseline gap-2">
              <input type="radio" name="reason" value={reason} required className="accent-accent" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="font-medium">Anything that helps us check (optional)</span>
        <textarea name="note" rows={3} maxLength={LIMITS.note} className="field mt-2" />
      </label>
      <p className="text-muted">
        Only moderators see your report. The{" "}
        <Link href="/rules" className="underline hover:text-ink">
          rules
        </Link>{" "}
        say what happens next.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="button" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </button>
        <p aria-live="polite" className="text-danger">
          {state.error}
        </p>
      </div>
    </form>
  );
}
