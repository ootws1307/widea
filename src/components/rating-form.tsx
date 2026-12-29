"use client";

import { startTransition, useActionState } from "react";
import { saveRating } from "@/app/ideas/actions";
import { LIMITS } from "@/lib/limits";
import { METRIC_TEXT, METRICS } from "@/lib/metrics";
import type { RatingInput } from "@/lib/ratings";

export function RatingForm({ slug, current }: { slug: string; current: RatingInput | null }) {
  const [state, action, pending] = useActionState(saveRating.bind(null, slug), {});

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => action(form));
      }}
      className="grid gap-4"
    >
      {METRICS.map((metric) => (
        <fieldset key={metric}>
          <legend className="text-sm">
            <span className="font-medium">{METRIC_TEXT[metric].label}.</span>{" "}
            <span className="text-muted">{METRIC_TEXT[metric].question}</span>
          </legend>
          <div className="mt-2 grid grid-cols-5 overflow-hidden rounded-md border border-line bg-surface">
            {[1, 2, 3, 4, 5].map((value) => (
              <label
                key={value}
                className="flex min-h-10 cursor-pointer items-center justify-center border-line text-sm tabular-nums not-first:border-l hover:bg-paper has-checked:bg-accent has-checked:font-semibold has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name={metric}
                  value={value}
                  required
                  defaultChecked={current?.[metric] === value}
                  className="sr-only"
                />
                {value}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <label className="text-sm">
        <span className="font-medium">What happened?</span>{" "}
        <span className="text-muted">
          Where you tried it and how it went, also when it failed. Shown here with your
          name and scores.
        </span>
        <textarea
          name="note"
          rows={3}
          maxLength={LIMITS.note}
          defaultValue={current?.note ?? ""}
          className="field mt-2"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="button button-primary" disabled={pending}>
          {pending ? "Saving…" : current ? "Update rating" : "Save rating"}
        </button>
        <p aria-live="polite" className="text-sm">
          {state.error && <span className="text-danger">{state.error}</span>}
          {state.saved && !pending && <span className="text-muted">Saved</span>}
        </p>
      </div>
    </form>
  );
}
