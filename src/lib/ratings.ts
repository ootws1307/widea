import { and, desc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rating, user } from "@/db/schema";
import { optionalText } from "./idea-input";
import { LIMITS } from "./limits";
import { isCounted } from "./visibility";

const score = z.coerce
  .number("Use a whole number from 1 to 5.")
  .int("Use a whole number from 1 to 5.")
  .min(1, "Use a whole number from 1 to 5.")
  .max(5, "Use a whole number from 1 to 5.");

export const ratingInput = z.object({
  creativity: score,
  practicality: score,
  result: score,
  note: optionalText(LIMITS.note, `Keep the note under ${LIMITS.note} characters.`),
});
export type RatingInput = z.infer<typeof ratingInput>;

export async function getRating(ideaId: string, memberId: string): Promise<RatingInput | null> {
  const [row] = await db
    .select({
      creativity: rating.creativity,
      practicality: rating.practicality,
      result: rating.result,
      note: rating.note,
    })
    .from(rating)
    .where(and(eq(rating.ideaId, ideaId), eq(rating.memberId, memberId)));
  return row ?? null;
}

/**
 * Saves a member's rating, replacing their earlier one. Returns false for
 * their own idea, which they cannot rate.
 */
export async function rateIdea(
  idea: { id: string; authorId: string },
  memberId: string,
  input: RatingInput,
) {
  if (idea.authorId === memberId) return false;
  const values = { ...input, updatedAt: new Date() };
  await db
    .insert(rating)
    .values({ ideaId: idea.id, memberId, ...values })
    .onConflictDoUpdate({ target: [rating.ideaId, rating.memberId], set: values });
  return true;
}

/** What members wrote after trying an idea, newest first. These are public. */
export async function ratingNotes(ideaId: string) {
  const rows = await db
    .select({
      username: user.username,
      name: user.name,
      image: user.image,
      creativity: rating.creativity,
      practicality: rating.practicality,
      result: rating.result,
      note: rating.note,
      date: rating.updatedAt,
    })
    .from(rating)
    .innerJoin(user, eq(user.id, rating.memberId))
    .where(and(eq(rating.ideaId, ideaId), isNotNull(rating.note), isCounted))
    .orderBy(desc(rating.updatedAt))
    .limit(30);
  return rows.map((row) => ({ ...row, note: row.note! }));
}

/** For moderators: takes a note down and keeps the scores. */
export async function removeNote(ideaId: string, memberId: string) {
  await db
    .update(rating)
    .set({ note: null })
    .where(and(eq(rating.ideaId, ideaId), eq(rating.memberId, memberId)));
}
