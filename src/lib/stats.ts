import { type SQL, sql } from "drizzle-orm";
import { db } from "@/db";
import { rating } from "@/db/schema";
import type { Metric, RankBy } from "./metrics";
import { isCounted } from "./visibility";

/** Average ratings as shown to people, on a scale of 1 to 5. */
export type Stats = Record<RankBy, number> & { count: number };

/**
 * Rankings use a weighted average: every idea starts with five imaginary
 * ratings of 3. One perfect rating then gives 3.3 instead of 5, and an idea
 * climbs as more people agree. Without ratings the score is exactly 3.
 */
const PRIOR_MEAN = 3;
const PRIOR_WEIGHT = 5;
export const UNRATED_SCORE = PRIOR_MEAN;

const overall = sql`((${rating.creativity} + ${rating.practicality} + ${rating.result}) / 3.0)`;

function average(value: SQL | (typeof rating)[Metric]) {
  return sql<number>`avg(${value})::float8`;
}

export function score(by: RankBy) {
  const value = by === "overall" ? overall : rating[by];
  return sql<number>`((${sql.raw(String(PRIOR_MEAN * PRIOR_WEIGHT))} + sum(${value})) / (${sql.raw(PRIOR_WEIGHT.toFixed(1))} + count(*)))::float8`;
}

export const statColumns = {
  count: sql<number>`count(*)::int`.as("rating_count"),
  creativity: average(rating.creativity).as("avg_creativity"),
  practicality: average(rating.practicality).as("avg_practicality"),
  result: average(rating.result).as("avg_result"),
  overall: average(overall).as("avg_overall"),
};

/** Ratings per idea. Ideas without ratings have no row. */
export const ideaStats = db
  .select({
    ideaId: rating.ideaId,
    ...statColumns,
    creativityScore: score("creativity").as("score_creativity"),
    practicalityScore: score("practicality").as("score_practicality"),
    resultScore: score("result").as("score_result"),
    overallScore: score("overall").as("score_overall"),
  })
  .from(rating)
  .where(isCounted)
  .groupBy(rating.ideaId)
  .as("idea_stats");
