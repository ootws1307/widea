"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { fieldErrors, ideaInput } from "@/lib/idea-input";
import { createIdea, DailyLimitError, deleteIdea, getIdea, updateIdea } from "@/lib/ideas";
import { ImageError } from "@/lib/images";
import { LIMITS } from "@/lib/limits";
import { findNote, reportIdea, reportInput, reportNote } from "@/lib/moderation";
import { rateIdea, ratingInput } from "@/lib/ratings";
import { getMember } from "@/lib/session";

export type SaveIdeaState = { error?: string; fields?: Record<string, string> };

const SIGNED_OUT = { error: "Your session has ended. Sign in again in another tab, then retry." };

/** Creates an idea, or updates the one called `slug`. */
export async function saveIdea(
  slug: string | null,
  _previous: SaveIdeaState,
  form: FormData,
): Promise<SaveIdeaState> {
  const member = await getMember();
  if (!member) return SIGNED_OUT;

  const parsed = ideaInput.safeParse({
    title: form.get("title"),
    summary: form.get("summary"),
    body: form.get("body"),
    tags: String(form.get("tags") ?? "").split(","),
    context: form.get("context"),
    outcome: form.get("outcome"),
    evidence: form.get("evidence"),
    demoHtml: form.get("demoHtml"),
  });
  if (!parsed.success) {
    return { error: "Some fields need another look.", fields: fieldErrors(parsed.error) };
  }

  const files = form
    .getAll("images")
    .filter((file): file is File => file instanceof File && file.size > 0);
  if (files.length > LIMITS.images || files.some((file) => file.size > LIMITS.imageBytes)) {
    return { fields: { images: `Add up to ${LIMITS.images} images of 5 MB or less.` } };
  }
  const uploads = await Promise.all(
    files.map(async (file) => Buffer.from(await file.arrayBuffer())),
  );

  let saved: string;
  try {
    if (slug === null) {
      saved = await createIdea(member.id, parsed.data, uploads);
    } else {
      const keep = form.getAll("keepImages").map(String);
      if (!(await updateIdea(member.id, slug, parsed.data, { keep, uploads }))) notFound();
      saved = slug;
    }
  } catch (error) {
    if (error instanceof ImageError) return { fields: { images: error.message } };
    if (error instanceof DailyLimitError) return { error: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  redirect(`/ideas/${saved}`);
}

export async function removeIdea(slug: string) {
  const member = await getMember();
  if (!member || !(await deleteIdea({ id: member.id, isModerator: false }, slug))) notFound();
  revalidatePath("/", "layout");
  redirect(`/members/${member.username}`);
}

export type SaveRatingState = { error?: string; saved?: boolean };

export async function saveRating(
  slug: string,
  _previous: SaveRatingState,
  form: FormData,
): Promise<SaveRatingState> {
  const [member, idea] = await Promise.all([getMember(), getIdea(slug)]);
  if (!member) return SIGNED_OUT;
  if (!idea) notFound();

  const parsed = ratingInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Choose 1 to 5 for all three." };
  if (!(await rateIdea(idea, member.id, parsed.data))) {
    return { error: "You cannot rate your own idea." };
  }
  revalidatePath("/", "layout");
  return { saved: true };
}

export type SendReportState = { error?: string };

/** Reports an idea, or the note that `noteAuthor` left on it. */
export async function sendReport(
  slug: string,
  noteAuthor: string | null,
  _previous: SendReportState,
  form: FormData,
): Promise<SendReportState> {
  const [member, idea] = await Promise.all([getMember(), getIdea(slug)]);
  if (!member) return SIGNED_OUT;
  if (!idea) notFound();

  const parsed = reportInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (noteAuthor !== null) {
    const note = await findNote(idea.id, noteAuthor);
    if (!note) return { error: "This note is no longer there." };
    if (!(await reportNote(note, member.id, parsed.data))) {
      return { error: "This is your own note. You can change it instead." };
    }
  } else if (!(await reportIdea(idea, member.id, parsed.data))) {
    return { error: "This is your own idea. You can delete it instead." };
  }
  revalidatePath("/", "layout");
  return {};
}
