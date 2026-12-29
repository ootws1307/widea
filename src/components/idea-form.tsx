"use client";

import Link from "next/link";
import { startTransition, useActionState, useDeferredValue, useState } from "react";
import { saveIdea } from "@/app/ideas/actions";
import { demoDocument } from "@/lib/demo";
import { IMAGE_TYPES, LIMITS } from "@/lib/limits";
import { OUTCOME_KEYS, OUTCOMES, type Outcome } from "@/lib/outcomes";
import { IdeaImage } from "./idea-image";

type Editable = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  context: string;
  outcome: Outcome;
  evidence: string | null;
  demoHtml: string | null;
  images: { id: string; width: number; height: number }[];
};

export function IdeaForm({ idea }: { idea?: Editable }) {
  const [state, action, pending] = useActionState(saveIdea.bind(null, idea?.slug ?? null), {});
  const [imageError, setImageError] = useState<string>();
  const [demo, setDemo] = useState(idea?.demoHtml ?? "");
  const previewedDemo = useDeferredValue(demo);
  const errors: Record<string, string> = {
    ...state.fields,
    ...(imageError && { images: imageError }),
  };

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    // Submitting by hand keeps what was typed when the server finds a problem.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const added = form.getAll("images").filter((file) => file instanceof File && file.size > 0) as File[];
    const total = added.length + form.getAll("keepImages").length;
    if (total > LIMITS.images || added.some((file) => file.size > LIMITS.imageBytes)) {
      setImageError(`An idea can have ${LIMITS.images} images of up to 5 MB each.`);
      return;
    }
    setImageError(undefined);
    startTransition(() => action(form));
  }

  return (
    <form onSubmit={submit} className="mt-8 grid max-w-3xl gap-7">
      <Field name="title" label="Title" error={errors.title}>
        <input
          name="title"
          required
          minLength={5}
          maxLength={LIMITS.title}
          defaultValue={idea?.title}
          placeholder="Game menu buttons made of torn paper"
          className="field"
        />
      </Field>
      <Field
        name="summary"
        label="Summary"
        hint="One sentence. This is what people and agents see in search results."
        error={errors.summary}
      >
        <textarea
          name="summary"
          required
          minLength={10}
          maxLength={LIMITS.summary}
          rows={2}
          defaultValue={idea?.summary}
          className="field"
        />
      </Field>
      <Field
        name="body"
        label="Description"
        hint="What makes it work, where it fits and where it does not, for someone who has never seen your project. If there are other ways to do it, say what sets yours apart. Markdown is fine."
        error={errors.body}
      >
        <textarea
          name="body"
          required
          minLength={20}
          maxLength={LIMITS.body}
          rows={9}
          defaultValue={idea?.body}
          className="field"
        />
      </Field>
      <Field
        name="context"
        label="Context"
        hint="Where you tried it or what it is meant for: the stack and versions, the scale, the limits you had. What works there may not work elsewhere."
        error={errors.context}
      >
        <textarea
          name="context"
          required
          minLength={10}
          maxLength={LIMITS.context}
          rows={2}
          defaultValue={idea?.context}
          placeholder="Node.js 24, Postgres 18, exports of more than 100,000 rows in a 2 GB container"
          className="field"
        />
      </Field>
      <Field
        name="outcome"
        label="How did it turn out?"
        hint="What did not work is worth sharing too. It spares others the detour."
        error={errors.outcome}
      >
        <select name="outcome" required defaultValue={idea?.outcome ?? ""} className="field">
          <option value="" disabled>
            Choose one
          </option>
          {OUTCOME_KEYS.map((key) => (
            <option key={key} value={key}>
              {OUTCOMES[key]}
            </option>
          ))}
        </select>
      </Field>
      <Field
        name="evidence"
        label="Evidence"
        hint="Optional. What you measured or saw, before and after, and how. Markdown is fine."
        error={errors.evidence}
      >
        <textarea
          name="evidence"
          maxLength={LIMITS.evidence}
          rows={3}
          defaultValue={idea?.evidence ?? ""}
          placeholder="Peak memory fell from 1.4 GB to 90 MB for the same 500,000 rows, measured with docker stats."
          className="field"
        />
      </Field>
      <Field
        name="tags"
        label="Tags"
        hint={`Up to ${LIMITS.tags}, separated by commas: the topic, the platform, what it improves.`}
        error={errors.tags}
      >
        <input
          name="tags"
          required
          defaultValue={idea?.tags.join(", ")}
          placeholder="menu, game-ui, playful"
          className="field"
        />
      </Field>
      <Field
        name="images"
        label="Images"
        hint={`Optional. Up to ${LIMITS.images} screenshots or GIFs of 5 MB or less. The first one is the cover.`}
        error={errors.images}
      >
        <input
          type="file"
          name="images"
          multiple
          accept={IMAGE_TYPES.join(",")}
          className="block w-full text-sm file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-line file:bg-surface file:px-4 file:font-medium"
        />
      </Field>
      {idea && idea.images.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">Keep these images</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {idea.images.map((image, index) => (
              <label key={image.id} className="grid gap-2 text-sm">
                <IdeaImage
                  image={image}
                  alt=""
                  sizes="160px"
                  className="h-25 w-40 rounded-md border border-line object-cover"
                />
                <span className="flex items-center gap-2">
                  <input type="checkbox" name="keepImages" value={image.id} defaultChecked />
                  Image {index + 1}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Field
        name="demoHtml"
        label="Live demo"
        hint="Optional. One HTML document with its own <style> and <script>. It runs in a sandbox without network access, so nothing can be loaded from other sites."
        error={errors.demoHtml}
      >
        <textarea
          name="demoHtml"
          maxLength={LIMITS.demoHtml}
          rows={10}
          value={demo}
          onChange={(event) => setDemo(event.target.value)}
          spellCheck={false}
          className="field font-mono text-[13px]"
        />
      </Field>
      {previewedDemo.trim() && (
        <div>
          <p className="mb-2 text-sm font-medium">Demo preview</p>
          <iframe
            srcDoc={demoDocument(previewedDemo)}
            title="Demo preview"
            sandbox="allow-scripts"
            className="h-96 w-full rounded-lg border border-line bg-white"
          />
        </div>
      )}
      <div>
        <div aria-live="polite">
          {state.error && <p className="mb-3 text-sm text-danger">{state.error}</p>}
        </div>
        <button className="button button-primary" disabled={pending}>
          {pending ? "Saving…" : idea ? "Save changes" : "Share idea"}
        </button>
        {!idea && (
          <p className="mt-3 text-sm text-muted">
            Share only what is yours to share, and keep to the{" "}
            <Link href="/rules" target="_blank" className="underline hover:text-ink">
              rules
            </Link>
            . Your idea is published under CC BY 4.0 with your name on it.
          </p>
        )}
      </div>
    </form>
  );
}

function Field({
  name,
  label,
  hint,
  error,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label data-field={name} className="block text-sm">
      <span className="font-medium">{label}</span>
      {hint && <span className="mt-0.5 block text-muted">{hint}</span>}
      <span className="mt-2 block">{children}</span>
      {error && <span className="mt-1.5 block text-danger">{error}</span>}
    </label>
  );
}
