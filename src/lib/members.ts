import { and, count, countDistinct, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { idea, rating, user } from "@/db/schema";
import { getBlock } from "./moderation";
import { score, statColumns } from "./stats";
import { isCounted, isPublic, type Viewer } from "./visibility";

/** Blocked members have no profile, except for moderators. */
export async function getProfile(username: string, viewer?: Viewer | null) {
  const [member] = await db
    .select({
      id: user.id,
      username: user.username,
      name: user.name,
      image: user.image,
      joinedAt: user.createdAt,
    })
    .from(user)
    .where(eq(user.username, username.toLowerCase()));
  if (!member) return null;
  const block = await getBlock(member.id);
  if (block && !viewer?.isModerator) return null;

  const [[{ ideas }], [received]] = await Promise.all([
    db
      .select({ ideas: count() })
      .from(idea)
      .where(and(eq(idea.authorId, member.id), isPublic)),
    db
      .select(statColumns)
      .from(rating)
      .innerJoin(idea, eq(idea.id, rating.ideaId))
      .where(and(eq(idea.authorId, member.id), isPublic, isCounted)),
  ]);
  return { ...member, ideas, stats: received.count ? received : null, block };
}

/** Members ranked by all the ratings their ideas received, weighted like ideas are. */
export async function topMembers(limit: number) {
  return db
    .select({
      username: user.username,
      name: user.name,
      image: user.image,
      ideas: countDistinct(idea.id),
      ratings: statColumns.count,
      overall: statColumns.overall,
    })
    .from(rating)
    .innerJoin(idea, eq(idea.id, rating.ideaId))
    .innerJoin(user, eq(user.id, idea.authorId))
    .where(and(isPublic, isCounted))
    .groupBy(user.id)
    .orderBy(desc(score("overall")), desc(count()), user.username)
    .limit(limit);
}
