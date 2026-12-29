"use client";

import { startTransition, useActionState } from "react";
import type { ReasonState } from "@/app/moderation/actions";
import { LIMITS } from "@/lib/limits";

/** A moderator's decision that needs a reason. */
export function ReasonForm({
  action,
  label,
  hint,
  button,
}: {
  action: (previous: ReasonState, form: FormData) => Promise<ReasonState>;
  label: string;
  hint: string;
  button: string;
}) {
  const [state, submit, pending] = useActionState(action, {});

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => submit(form));
      }}
    >
      <label className="block text-sm">
        <span className="font-medium">{label}</span>
        <span className="mt-0.5 block text-muted">{hint}</span>
        <input
          name="reason"
          required
          minLength={5}
          maxLength={LIMITS.note}
          autoComplete="off"
          className="field mt-2"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className="button text-danger" disabled={pending}>
          {pending ? "One moment…" : button}
        </button>
        <p aria-live="polite" className="text-sm text-danger">
          {state.error}
        </p>
      </div>
    </form>
  );
}
