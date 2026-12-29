"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CopyButton } from "@/components/copy-button";
import {
  DEFAULT_TOKEN_DAYS,
  MAX_TOKEN_NAME_LENGTH,
  TOKEN_DAYS,
} from "@/lib/tokens";
import { createToken } from "./actions";

export function CreateTokenForm({ activeIds }: { activeIds: string[] }) {
  const [state, action, pending] = useActionState(createToken, {});
  // Drops the new token from view when it is revoked right away.
  const created =
    state.created && activeIds.includes(state.created.id) ? state.created : null;

  return (
    <section className="mt-8">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1 text-sm font-medium">
          Name
          <input
            name="name"
            required
            maxLength={MAX_TOKEN_NAME_LENGTH}
            placeholder="Work laptop"
            autoComplete="off"
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="text-sm font-medium">
          Expires after
          <select
            name="days"
            defaultValue={DEFAULT_TOKEN_DAYS}
            className="field mt-1.5 font-normal"
          >
            {TOKEN_DAYS.map((days) => (
              <option key={days} value={days}>
                {days} days
              </option>
            ))}
          </select>
        </label>
        <button className="button button-primary" disabled={pending}>
          {pending ? "Creating…" : "Create token"}
        </button>
      </form>
      <div aria-live="polite">
        {state.error && <p className="mt-3 text-sm text-danger">{state.error}</p>}
        {created && <NewToken key={created.id} token={created.token} />}
      </div>
    </section>
  );
}

function NewToken({ token }: { token: string }) {
  return (
    <div className="mt-5 rounded-md border border-accent bg-surface p-4">
      <p className="text-sm font-medium">
        Copy your token now. You will not see it again.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="min-w-0 flex-1 font-mono text-sm break-all select-all">
          {token}
        </code>
        <CopyButton text={token} />
      </div>
      <p className="mt-3 text-sm text-muted">
        The <Link href="/skills" className="underline hover:text-ink">install command</Link>{" "}
        asks for it when it is not connected yet.
      </p>
    </div>
  );
}
