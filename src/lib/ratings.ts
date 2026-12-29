import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rating } from "@/db/schema";

const score = z.coerce
  .number("Use a whole number from 1 to 5.")
  .int("Use a whole number from 1 to 5.")
  .min(1, "Use a whole number from 1 to 5.")
  .max(5, "Use a whole number from 1 to 5.");

export const ratingInput = z.object({ creativity: score, practicality: score, result: score });
export type RatingInput = z.infer<typeof ratingInput>;

export async function getRating(ideaId: string, memberId: string): Promise<RatingInput | null> {
  const [row] = await db
    .select({
      creativity: rating.creativity,
      practicality: rating.practicality,
      result: rating.result,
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
