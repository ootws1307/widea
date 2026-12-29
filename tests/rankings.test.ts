import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import { idea } from "@/db/schema";
import { createIdea, findIdeas, getIdea } from "@/lib/ideas";
import { getProfile, topMembers } from "@/lib/members";
import type { Sort } from "@/lib/metrics";
import { rateIdea } from "@/lib/ratings";
import { newMember } from "./members";

const draft = {
  summary: "Something to put in a ranking.",
  body: "Long enough to be a description.",
  tags: ["ranking"],
  context: "A test of the rankings.",
  outcome: "untried" as const,
  evidence: null,
  demoHtml: null,
};

describe("rankings", () => {
  let loved: string, lucky: string, clever: string, unrated: string;

  beforeAll(async () => {
    await db.delete(idea);
    const members = [];
    for (const login of ["star", "one-hit", "v1", "v2", "v3", "v4", "v5", "v6"]) {
      members.push(await newMember(login));
    }
    const [star, oneHit, ...voters] = members;
    loved = await createIdea(star.id, { ...draft, title: "Loved by many" });
    clever = await createIdea(star.id, { ...draft, title: "Clever but impractical" });
    lucky = await createIdea(oneHit.id, { ...draft, title: "One perfect rating" });
    unrated = await createIdea(oneHit.id, { ...draft, title: "Nobody tried this" });

    const rate = async (slug: string, member: { id: string }, scores: [number, number, number]) => {
      const [creativity, practicality, result] = scores;
      await rateIdea((await getIdea(slug))!, member.id, {
        creativity,
        practicality,
        result,
        note: null,
      });
    };
    for (const voter of voters) {
      await rate(loved, voter, [4, 5, 5]);
      await rate(clever, voter, [5, 1, 2]);
    }
    await rate(lucky, voters[0], [5, 5, 5]);
  });

  const sorted = async (sort: Sort) =>
    (await findIdeas({ sort })).ideas.map((card) => card.slug);

  it("puts broad agreement above a single perfect rating", async () => {
    expect(await sorted("top")).toEqual([loved, lucky, unrated, clever]);
  });

  it("ranks by a single metric", async () => {
    expect(await sorted("creativity")).toEqual([clever, loved, lucky, unrated]);
    expect((await sorted("practicality")).at(-1)).toBe(clever);
  });

  it("shows plain averages, not the weighted score", async () => {
    expect((await getIdea(lucky))!.stats).toEqual({
      count: 1,
      creativity: 5,
      practicality: 5,
      result: 5,
      overall: 5,
    });
  });

  it("ranks members by all the ratings they received", async () => {
    const members = await topMembers(10);
    expect(members.map(({ username, ideas, ratings }) => ({ username, ideas, ratings }))).toEqual([
      { username: "star", ideas: 2, ratings: 12 },
      { username: "one-hit", ideas: 1, ratings: 1 },
    ]);
  });

  it("sums a profile up", async () => {
    const profile = (await getProfile("Star"))!;
    expect(profile.ideas).toBe(2);
    expect(profile.stats?.count).toBe(12);
    expect(profile.stats?.overall).toBeCloseTo((14 / 3 + 8 / 3) / 2);
    expect(profile).not.toHaveProperty("email");
    expect((await getProfile("v1"))!.stats).toBeNull();
    expect(await getProfile("nobody")).toBeNull();
  });
});
