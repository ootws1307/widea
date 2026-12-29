import { eq, or, type SQL, sql } from "drizzle-orm";
import { idea, memberBlock, rating } from "@/db/schema";

export type Viewer = { id: string; isModerator: boolean };

export const isPublic = sql<boolean>`(${idea.hiddenAt} is null and not exists (select 1 from ${memberBlock} where ${memberBlock.memberId} = ${idea.authorId}))`;

/** What a moderator took down stays visible to its author and to moderators. */
export function visibleTo(viewer?: Viewer | null): SQL | undefined {
  if (viewer?.isModerator) return undefined;
  return viewer ? or(isPublic, eq(idea.authorId, viewer.id)) : isPublic;
}

/** Ratings by blocked members count for nothing. */
export const isCounted = sql`not exists (select 1 from ${memberBlock} where ${memberBlock.memberId} = ${rating.memberId})`;
