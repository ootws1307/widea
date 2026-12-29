"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { deleteIdea, getIdea } from "@/lib/ideas";
import { getProfile } from "@/lib/members";
import {
  blockMember,
  dismissNoteReports,
  dismissReports,
  findNote,
  hideIdea,
  moderationReason,
  removeNote,
  removeRating,
  restoreIdea,
  unblockMember,
} from "@/lib/moderation";
import { getMember } from "@/lib/session";

export type ReasonState = { error?: string };

/** Every action here starts with this: the pages only hide the buttons. */
async function requireModerator() {
  const member = await getMember();
  if (!member?.isModerator) notFound();
  return member;
}

async function findIdea(slug: string) {
  return (await getIdea(slug, await requireModerator())) ?? notFound();
}

async function findProfile(username: string) {
  return (await getProfile(username, await requireModerator())) ?? notFound();
}

export async function keepIdea(slug: string) {
  await dismissReports((await findIdea(slug)).id);
  revalidatePath("/", "layout");
}

export async function takeDown(
  slug: string,
  _previous: ReasonState,
  form: FormData,
): Promise<ReasonState> {
  const idea = await findIdea(slug);
  const reason = moderationReason.safeParse(form.get("reason") ?? "");
  if (!reason.success) return { error: reason.error.issues[0].message };
  await hideIdea(idea.id, reason.data);
  revalidatePath("/", "layout");
  return {};
}

export async function putBack(slug: string) {
  await restoreIdea((await findIdea(slug)).id);
  revalidatePath("/", "layout");
}

export async function deleteForGood(slug: string) {
  if (!(await deleteIdea(await requireModerator(), slug))) notFound();
  revalidatePath("/", "layout");
  redirect("/moderation");
}

async function findReportedNote(slug: string, author: string) {
  return (await findNote((await findIdea(slug)).id, author)) ?? notFound();
}

export async function keepNote(slug: string, author: string) {
  await dismissNoteReports(await findReportedNote(slug, author));
  revalidatePath("/", "layout");
}

export async function takeDownNote(slug: string, author: string) {
  await removeNote(await findReportedNote(slug, author));
  revalidatePath("/", "layout");
}

export async function takeDownRating(slug: string, author: string) {
  await removeRating(await findReportedNote(slug, author));
  revalidatePath("/", "layout");
}

export async function block(
  username: string,
  _previous: ReasonState,
  form: FormData,
): Promise<ReasonState> {
  const profile = await findProfile(username);
  const reason = moderationReason.safeParse(form.get("reason") ?? "");
  if (!reason.success) return { error: reason.error.issues[0].message };
  if (!(await blockMember(profile, reason.data))) {
    return { error: "Moderators cannot be blocked." };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function unblock(username: string) {
  await unblockMember((await findProfile(username)).id);
  revalidatePath("/", "layout");
}
