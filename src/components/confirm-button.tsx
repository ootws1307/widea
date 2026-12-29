"use client";

import { useState, useTransition } from "react";

/** A button that asks once more before it runs an action that cannot be undone. */
export function ConfirmButton({
  action,
  label,
  accessibleLabel,
  confirmLabel,
}: {
  action: () => Promise<void>;
  label: string;
  accessibleLabel?: string;
  confirmLabel: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        className="button"
        aria-label={accessibleLabel}
        onClick={() => setConfirming(true)}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="button text-danger"
        disabled={pending}
        onClick={() => startTransition(action)}
      >
        {pending ? "One moment…" : confirmLabel}
      </button>
      <button
        type="button"
        className="button"
        disabled={pending}
        onClick={() => setConfirming(false)}
      >
        Keep
      </button>
    </div>
  );
}
