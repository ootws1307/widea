import { and, asc, countDistinct, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/db";
import { idea, memberBlock, noteReport, rating, report, session, user } from "@/db/schema";
import { LIMITS } from "./limits";
import { REPORT_REASONS, type ReportReason } from "./report-reasons";
import { isCounted, isPublic } from "./visibility";

/**
 * Moderators are named in the server's settings rather than in the database,
 * so nothing on the site can turn a member into one.
 */
export function isModerator(username: string) {
  const names = process.env.MODERATORS?.toLowerCase().split(/[\s,]+/) ?? [];
  return names.includes(username);
}

export const reportInput = z.object({
  reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]], {
    error: `Choose one of: ${Object.keys(REPORT_REASONS).join(", ")}.`,
  }),
  note: z
    .string()
    .trim()
    .max(LIMITS.note, `Keep the note under ${LIMITS.note} characters.`)
    .nullish()
    .transform((note) => note || null),
});

/** A note is known by the idea it is on and the member who wrote it. */
type Note = { ideaId: string; authorId: string };

/** Why something was taken down. For ideas, the author reads this. */
export const moderationReason = z
  .string()
  .trim()
  .min(5, "Give a reason of at least 5 characters.")
  .max(LIMITS.note, `Keep the reason under ${LIMITS.note} characters.`);

/** Returns false for the member's own idea, which they can simply delete. */
export async function reportIdea(
  target: { id: string; authorId: string },
  reporterId: string,
  input: z.infer<typeof reportInput>,
) {
  if (target.authorId === reporterId) return false;
  const values = { ...input, createdAt: new Date(), resolvedAt: null };
  await db
    .insert(report)
    .values({ ideaId: target.id, reporterId, ...values })
    .onConflictDoUpdate({ target: [report.ideaId, report.reporterId], set: values });
  return true;
}

export async function hasOpenReport(ideaId: string, reporterId: string) {
  const rows = await db
    .select({ ideaId: report.ideaId })
    .from(report)
    .where(
      and(
        eq(report.ideaId, ideaId),
        eq(report.reporterId, reporterId),
        isNull(report.resolvedAt),
      ),
    );
  return rows.length > 0;
}

/** Open reports, oldest first: all of them, or those about one idea. */
export async function openReports(ideaId?: string) {
  const rows = await db
    .select({
      slug: idea.slug,
      title: idea.title,
      reason: report.reason,
      note: report.note,
      createdAt: report.createdAt,
      reporter: user.username,
    })
    .from(report)
    .innerJoin(idea, eq(idea.id, report.ideaId))
    .innerJoin(user, eq(user.id, report.reporterId))
    .where(and(isNull(report.resolvedAt), ideaId ? eq(idea.id, ideaId) : isPublic))
    .orderBy(asc(report.createdAt))
    .limit(200);
  return rows.map((row) => ({ ...row, reason: row.reason as ReportReason }));
}

export type OpenReport = Awaited<ReturnType<typeof openReports>>[number];

/** A note that members can see, or null. */
export async function findNote(ideaId: string, username: string): Promise<Note | null> {
  const [note] = await db
    .select({ ideaId: rating.ideaId, authorId: rating.memberId })
    .from(rating)
    .innerJoin(user, eq(user.id, rating.memberId))
    .where(
      and(
        eq(rating.ideaId, ideaId),
        eq(user.username, username.toLowerCase()),
        isNotNull(rating.note),
        isCounted,
      ),
    );
  return note ?? null;
}

/** Returns false for the member's own note, which they can simply change. */
export async function reportNote(
  target: Note,
  reporterId: string,
  input: z.infer<typeof reportInput>,
) {
  if (target.authorId === reporterId) return false;
  const values = { ...input, createdAt: new Date(), resolvedAt: null };
  await db
    .insert(noteReport)
    .values({ ideaId: target.ideaId, authorId: target.authorId, reporterId, ...values })
    .onConflictDoUpdate({
      target: [noteReport.ideaId, noteReport.authorId, noteReport.reporterId],
      set: values,
    });
  return true;
}

/** The authors whose notes on an idea this member has reported. */
export async function notesReportedBy(reporterId: string, ideaId: string) {
  const rows = await db
    .select({ authorId: noteReport.authorId })
    .from(noteReport)
    .where(
      and(
        eq(noteReport.ideaId, ideaId),
        eq(noteReport.reporterId, reporterId),
        isNull(noteReport.resolvedAt),
      ),
    );
  return new Set(rows.map((row) => row.authorId));
}

const isOpenNoteReport = and(isNull(noteReport.resolvedAt), isNotNull(rating.note), isCounted);
const isReportedNote = and(
  eq(rating.ideaId, noteReport.ideaId),
  eq(rating.memberId, noteReport.authorId),
);

/** Open reports about notes, oldest first: all of them, or those on one idea. */
export async function openNoteReports(ideaId?: string) {
  const author = alias(user, "note_author");
  const rows = await db
    .select({
      slug: idea.slug,
      title: idea.title,
      author: author.username,
      text: rating.note,
      reason: noteReport.reason,
      note: noteReport.note,
      createdAt: noteReport.createdAt,
      reporter: user.username,
    })
    .from(noteReport)
    .innerJoin(rating, isReportedNote)
    .innerJoin(idea, eq(idea.id, noteReport.ideaId))
    .innerJoin(author, eq(author.id, noteReport.authorId))
    .innerJoin(user, eq(user.id, noteReport.reporterId))
    .where(and(isOpenNoteReport, ideaId ? eq(idea.id, ideaId) : isPublic))
    .orderBy(asc(noteReport.createdAt))
    .limit(200);
  return rows.map((row) => ({ ...row, reason: row.reason as ReportReason }));
}

/** How many ideas and notes wait for a decision. */
export async function countReported() {
  const [[{ ideas }], [{ notes }]] = await Promise.all([
    db
      .select({ ideas: countDistinct(report.ideaId) })
      .from(report)
      .innerJoin(idea, eq(idea.id, report.ideaId))
      .where(and(isNull(report.resolvedAt), isPublic)),
    db
      .select({ notes: countDistinct(sql`(${noteReport.ideaId}, ${noteReport.authorId})`) })
      .from(noteReport)
      .innerJoin(rating, isReportedNote)
      .innerJoin(idea, eq(idea.id, noteReport.ideaId))
      .where(and(isOpenNoteReport, isPublic)),
  ]);
  return ideas + notes;
}

/** Closes the reports about a note and leaves it up. */
export async function dismissNoteReports({ ideaId, authorId }: Note) {
  await db
    .update(noteReport)
    .set({ resolvedAt: new Date() })
    .where(
      and(
        eq(noteReport.ideaId, ideaId),
        eq(noteReport.authorId, authorId),
        isNull(noteReport.resolvedAt),
      ),
    );
}

/** Takes a note down and keeps the scores. */
export async function removeNote(target: Note) {
  await db
    .update(rating)
    .set({ note: null })
    .where(and(eq(rating.ideaId, target.ideaId), eq(rating.memberId, target.authorId)));
  await dismissNoteReports(target);
}

/** Removes a note together with its scores. The reports about it go with them. */
export async function removeRating({ ideaId, authorId }: Note) {
  await db.delete(rating).where(and(eq(rating.ideaId, ideaId), eq(rating.memberId, authorId)));
}

/** Closes the reports about an idea and leaves it up. */
export async function dismissReports(ideaId: string) {
  await db
    .update(report)
    .set({ resolvedAt: new Date() })
    .where(and(eq(report.ideaId, ideaId), isNull(report.resolvedAt)));
}

export async function hideIdea(ideaId: string, reason: string) {
  await db
    .update(idea)
    .set({ hiddenAt: new Date(), hiddenReason: reason })
    .where(eq(idea.id, ideaId));
  await dismissReports(ideaId);
}

export async function restoreIdea(ideaId: string) {
  await db.update(idea).set({ hiddenAt: null, hiddenReason: null }).where(eq(idea.id, ideaId));
}

/** Hidden ideas. Those their author has edited since come first. */
export async function hiddenIdeas() {
  const editedSince = sql<boolean>`${idea.updatedAt} > ${idea.hiddenAt}`;
  return db
    .select({
      slug: idea.slug,
      title: idea.title,
      author: user.username,
      reason: idea.hiddenReason,
      hiddenAt: idea.hiddenAt,
      editedSince,
    })
    .from(idea)
    .innerJoin(user, eq(user.id, idea.authorId))
    .where(isNotNull(idea.hiddenAt))
    .orderBy(desc(editedSince), desc(idea.hiddenAt))
    .limit(100);
}

/** Returns false for moderators, who can only be removed in the server's settings. */
export async function blockMember(member: { id: string; username: string }, reason: string) {
  if (isModerator(member.username)) return false;
  await db.transaction(async (tx) => {
    await tx
      .insert(memberBlock)
      .values({ memberId: member.id, reason })
      .onConflictDoUpdate({ target: memberBlock.memberId, set: { reason } });
    await tx.delete(session).where(eq(session.userId, member.id));
    await tx.delete(report).where(and(eq(report.reporterId, member.id), isNull(report.resolvedAt)));
    await tx
      .delete(noteReport)
      .where(and(eq(noteReport.reporterId, member.id), isNull(noteReport.resolvedAt)));
  });
  return true;
}

export async function unblockMember(memberId: string) {
  await db.delete(memberBlock).where(eq(memberBlock.memberId, memberId));
}

export async function getBlock(memberId: string) {
  const [block] = await db.select().from(memberBlock).where(eq(memberBlock.memberId, memberId));
  return block ?? null;
}

export async function blockedMembers() {
  return db
    .select({
      username: user.username,
      reason: memberBlock.reason,
      createdAt: memberBlock.createdAt,
    })
    .from(memberBlock)
    .innerJoin(user, eq(user.id, memberBlock.memberId))
    .orderBy(desc(memberBlock.createdAt))
    .limit(100);
}
