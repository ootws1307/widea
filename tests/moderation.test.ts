import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PUT as putReport } from "@/app/api/v1/ideas/[slug]/report/route";
import { PUT as putRating } from "@/app/api/v1/ideas/[slug]/rating/route";
import { GET as getOne } from "@/app/api/v1/ideas/[slug]/route";
import { GET as getMany } from "@/app/api/v1/ideas/route";
import { GET as getDemo } from "@/app/demos/[slug]/route";
import { GET as getImage } from "@/app/images/[id]/route";
import { sendReport } from "@/app/ideas/actions";
import * as actions from "@/app/moderation/actions";
import { db } from "@/db";
import { idea, memberBlock, report } from "@/db/schema";
import { auth } from "@/lib/auth";
import {
  createIdea,
  DailyLimitError,
  deleteIdea,
  findIdeas,
  getIdea,
  popularTags,
  updateIdea,
} from "@/lib/ideas";
import { LIMITS } from "@/lib/limits";
import { getProfile, topMembers } from "@/lib/members";
import {
  blockMember,
  countReported,
  dismissReports,
  hiddenIdeas,
  hideIdea,
  isModerator,
  openNoteReports,
  openReports,
  reportIdea,
  restoreIdea,
  unblockMember,
} from "@/lib/moderation";
import { rateIdea, ratingNotes } from "@/lib/ratings";
import { getMember } from "@/lib/session";
import { signInWithGitHub } from "./github";
import { newMember } from "./members";

vi.mock("@/lib/session", () => ({ getMember: vi.fn(async () => null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

type Member = Awaited<ReturnType<typeof newMember>>;
const as = (member: Member, moderates = false) => ({ id: member.id, isModerator: moderates });
const viewAs = (viewer: ReturnType<typeof as> | null) =>
  vi.mocked(getMember).mockResolvedValue(viewer as Awaited<ReturnType<typeof getMember>>);

const draft = {
  title: "Moderated idea",
  summary: "Something a moderator will look at.",
  body: "Long enough to be a description.",
  tags: ["questionable"],
  context: "A test of moderation.",
  outcome: "untried" as const,
  evidence: null,
  demoHtml: "<p>demo</p>",
};
const spam = { reason: "spam", note: null } as const;
const at = <T extends object>(params: T) => ({ params: Promise.resolve(params) });

function call(member: Member, body?: object) {
  return new Request("http://localhost:3000/api/v1/ideas?q=moderated", {
    method: body ? "PUT" : "GET",
    body: body && JSON.stringify(body),
    headers: { authorization: `Bearer ${member.token}` },
  });
}

let author: Member, reader: Member, moderator: Member;
beforeAll(async () => {
  author = await newMember("mod-author");
  reader = await newMember("mod-reader");
  moderator = await newMember("mod-boss");
  process.env.MODERATORS = "someone, Mod-Boss";
});

let slug: string, target: NonNullable<Awaited<ReturnType<typeof getIdea>>>;
beforeEach(async () => {
  viewAs(null);
  await db.delete(memberBlock);
  await db.delete(idea);
  const png = await sharp({ create: { width: 1200, height: 600, channels: 3, background: "red" } })
    .png()
    .toBuffer();
  slug = await createIdea(author.id, draft, [png]);
  target = (await getIdea(slug))!;
});

describe("reports", () => {
  it("reach the queue once per member and leave it when dismissed", async () => {
    expect(await reportIdea(target, reader.id, spam)).toBe(true);
    await reportIdea(target, reader.id, { reason: "stolen", note: "This is mine." });
    await reportIdea(target, moderator.id, spam);

    expect(await openReports()).toMatchObject([
      { slug, reason: "stolen", note: "This is mine.", reporter: "mod-reader" },
      { slug, reason: "spam", reporter: "mod-boss" },
    ]);
    expect(await countReported()).toBe(1);

    await dismissReports(target.id);
    expect(await countReported()).toBe(0);
    expect(await getIdea(slug)).not.toBeNull();

    await reportIdea(target, reader.id, spam);
    expect(await countReported()).toBe(1);
  });

  it("can be sent through the API, but not about your own idea", async () => {
    const send = async (member: Member, body: object) => {
      const response = await putReport(call(member, body), at({ slug }));
      return { status: response.status, body: await response.json() };
    };
    expect((await send(reader, { reason: "unsafe", note: " Orders my agent around " })).status).toBe(200);
    expect(await openReports()).toMatchObject([{ reason: "unsafe", note: "Orders my agent around" }]);

    const invalid = await send(reader, { reason: "boring" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields.reason).toMatch(/^Choose one of: spam, /);
    expect((await send(author, spam)).body.error.code).toBe("own_idea");
  });
});

describe("a hidden idea", () => {
  beforeEach(async () => {
    await rateIdea(target, reader.id, { creativity: 5, practicality: 5, result: 5, note: null });
    await reportIdea(target, reader.id, spam);
    await hideIdea(target.id, "This is an advert.");
  });

  it("is gone from every public place", async () => {
    expect(await getIdea(slug)).toBeNull();
    expect(await getIdea(slug, as(reader))).toBeNull();
    expect((await findIdeas({ q: "moderated" })).ideas).toEqual([]);
    expect((await findIdeas({ authorId: author.id, viewer: as(reader) })).ideas).toEqual([]);
    expect(await popularTags(10)).toEqual([]);
    expect(await topMembers(10)).toEqual([]);
    expect(await getProfile("mod-author")).toMatchObject({ ideas: 0, stats: null });
    expect((await getOne(call(reader), at({ slug }))).status).toBe(404);
    expect((await putRating(call(reader, {}), at({ slug }))).status).toBe(404);
    expect(await countReported()).toBe(0);
  });

  it("no longer serves its images and demo, except to its author and moderators", async () => {
    const statuses = async () => {
      const image = at({ id: target.images[0].id });
      const responses = await Promise.all([
        getImage(new Request("http://x/"), image),
        getImage(new Request("http://x/?size=small"), image),
        getDemo(new Request("http://x/"), at({ slug })),
      ]);
      return responses.map((response) => response.status);
    };
    expect(await statuses()).toEqual([404, 404, 404]);
    viewAs(as(reader));
    expect(await statuses()).toEqual([404, 404, 404]);
    viewAs(as(author));
    expect(await statuses()).toEqual([200, 200, 200]);
    viewAs(as(moderator, true));
    expect(await statuses()).toEqual([200, 200, 200]);
  });

  it("tells its author why, and shows moderators when it was edited", async () => {
    expect((await getIdea(slug, as(author)))!.hidden?.reason).toBe("This is an advert.");
    expect((await findIdeas({ authorId: author.id, viewer: as(author) })).ideas[0].hidden).toBe(true);

    expect(await hiddenIdeas()).toMatchObject([{ slug, editedSince: false }]);
    const keep = target.images.map(({ id }) => id);
    await updateIdea(author.id, slug, { ...draft, title: "Without the advert" }, { keep, uploads: [] });
    expect(await hiddenIdeas()).toMatchObject([{ slug, editedSince: true }]);
    expect(await getIdea(slug)).toBeNull();

    await restoreIdea(target.id);
    expect(await getIdea(slug)).toMatchObject({ title: "Without the advert", hidden: null });
  });

  it("can be deleted by a moderator, but not by other members", async () => {
    expect(await deleteIdea(as(reader), slug)).toBe(false);
    expect(await deleteIdea(as(moderator, true), slug)).toBe(true);
    expect(await db.select().from(report)).toEqual([]);
  });
});

describe("a blocked member", () => {
  it("loses sessions, tokens and everything public until unblocked", async () => {
    const spammer = await newMember("mod-spammer");
    const theirs = await createIdea(spammer.id, { ...draft, title: "Buy my moderated pills" });
    await rateIdea(target, spammer.id, { creativity: 1, practicality: 1, result: 1, note: "Buy pills" });
    await reportIdea(target, spammer.id, spam);
    expect((await getIdea(slug))!.stats?.count).toBe(1);
    expect(await ratingNotes(target.id)).toHaveLength(1);

    expect(await blockMember(spammer, "Only posts adverts.")).toBe(true);

    expect(await auth.api.getSession({ headers: spammer.headers })).toBeNull();
    const refused = await getMany(call(spammer));
    expect(refused.status).toBe(403);
    expect((await refused.json()).error.code).toBe("blocked");
    expect(await getIdea(theirs)).toBeNull();
    expect(await getProfile("mod-spammer")).toBeNull();
    expect((await getProfile("mod-spammer", as(moderator, true)))!.block?.reason).toBe("Only posts adverts.");
    expect((await getIdea(slug))!.stats).toBeNull();
    expect(await ratingNotes(target.id)).toEqual([]);
    expect(await countReported()).toBe(0);

    await unblockMember(spammer.id);
    expect((await getMany(call(spammer))).status).toBe(200);
    expect(await getIdea(theirs)).not.toBeNull();
    expect((await getIdea(slug))!.stats?.count).toBe(1);
  });

  it("cannot sign in again", async () => {
    const profile = { id: 987_654_321, login: "mod-returner", email: "returner@example.com" };
    const first = await signInWithGitHub(profile);
    const session = await auth.api.getSession({ headers: first.headers });
    await blockMember({ id: session!.user.id, username: "mod-returner" }, "Came back to spam.");

    const second = await signInWithGitHub(profile);
    expect(second.location).toMatch(/^\/sign-in-error\?error=account_blocked/);
    expect(await auth.api.getSession({ headers: second.headers })).toBeNull();
  });
});

describe("moderators", () => {
  it("come from the server's settings and cannot be blocked", async () => {
    expect(isModerator("mod-boss")).toBe(true);
    expect(isModerator("mod")).toBe(false);
    expect(isModerator("")).toBe(false);
    expect(await blockMember(moderator, "A coup.")).toBe(false);
  });

  it("are the only ones whose actions do anything", async () => {
    const form = new FormData();
    form.set("reason", "Because I can.");
    const attempts = () => [
      actions.keepIdea(slug),
      actions.takeDown(slug, {}, form),
      actions.putBack(slug),
      actions.deleteForGood(slug),
      actions.block("mod-reader", {}, form),
      actions.unblock("mod-reader"),
      actions.keepNote(slug, "mod-reader"),
      actions.takeDownNote(slug, "mod-reader"),
      actions.takeDownRating(slug, "mod-reader"),
    ];
    for (const viewer of [null, as(reader), as(author)]) {
      viewAs(viewer);
      for (const attempt of attempts()) await expect(attempt).rejects.toThrow("404");
    }
    expect(await getIdea(slug)).not.toBeNull();
    expect(await getProfile("mod-reader")).not.toBeNull();

    viewAs(as(moderator, true));
    expect(await actions.takeDown(slug, {}, new FormData())).toEqual({
      error: "Give a reason of at least 5 characters.",
    });
    expect(await actions.takeDown(slug, {}, form)).toEqual({});
    expect(await getIdea(slug)).toBeNull();
  });
});

describe("a note", () => {
  const scores = { creativity: 2, practicality: 2, result: 2 };
  const report = async (member: Member, body: object) => {
    const response = await putReport(call(member, body), at({ slug }));
    return { status: response.status, body: await response.json() };
  };
  const aboutNote = { reason: "harmful", noteAuthor: "Mod-Reader" };
  beforeEach(async () => {
    await rateIdea(target, reader.id, { ...scores, note: "Something rude." });
  });

  it("can be reported by the author of the idea, without reporting the idea", async () => {
    expect((await report(author, { ...aboutNote, note: "Insults me" })).status).toBe(200);
    expect((await report(author, aboutNote)).status).toBe(200);
    expect(await openNoteReports()).toMatchObject([
      { slug, author: "mod-reader", text: "Something rude.", reason: "harmful", reporter: "mod-author" },
    ]);
    expect(await openReports()).toEqual([]);
    expect(await countReported()).toBe(1);

    // From the page as well, where the same member may report the idea itself too.
    const form = new FormData();
    form.set("reason", "spam");
    viewAs(as(moderator));
    expect(await sendReport(slug, "mod-reader", {}, form)).toEqual({});
    expect(await sendReport(slug, null, {}, form)).toEqual({});
    expect(await openNoteReports(target.id)).toHaveLength(2);
    expect(await countReported()).toBe(2);
  });

  it("cannot be reported by its own author or when it is not there", async () => {
    expect((await report(reader, aboutNote)).body.error.code).toBe("own_note");
    expect((await report(author, { ...aboutNote, noteAuthor: "mod-boss" })).status).toBe(404);
    expect((await report(author, { ...aboutNote, noteAuthor: "" })).status).toBe(400);
    expect(await countReported()).toBe(0);
  });

  it("stays when a moderator closes the reports, and can be reported again", async () => {
    await report(author, aboutNote);
    viewAs(as(moderator, true));
    await actions.keepNote(slug, "mod-reader");
    expect(await countReported()).toBe(0);
    expect(await ratingNotes(target.id)).toHaveLength(1);

    await report(author, aboutNote);
    expect(await countReported()).toBe(1);
  });

  it("can be removed by a moderator while the scores stay", async () => {
    await report(author, aboutNote);
    viewAs(as(moderator, true));
    await actions.takeDownNote(slug, "mod-reader");
    expect(await ratingNotes(target.id)).toEqual([]);
    expect((await getIdea(slug))!.stats?.count).toBe(1);

    // A new note starts without the old reports.
    await rateIdea(target, reader.id, { ...scores, note: "Something better." });
    expect(await countReported()).toBe(0);
  });

  it("can be removed together with its scores, and only those", async () => {
    await rateIdea(target, moderator.id, { ...scores, result: 5, note: "It worked for me." });
    await report(author, aboutNote);
    viewAs(as(reader));
    await expect(actions.takeDownRating(slug, "mod-reader")).rejects.toThrow("404");
    expect((await getIdea(slug))!.stats?.count).toBe(2);

    viewAs(as(moderator, true));
    await actions.takeDownRating(slug, "mod-reader");
    expect(await ratingNotes(target.id)).toMatchObject([{ username: "mod-boss" }]);
    expect((await getIdea(slug))!.stats).toMatchObject({ count: 1, result: 5 });
    expect(await countReported()).toBe(0);

    // The member may rate again, and starts without the old reports.
    await rateIdea(target, reader.id, { ...scores, note: "Something better." });
    expect((await getIdea(slug))!.stats?.count).toBe(2);
    expect(await countReported()).toBe(0);
  });

  it("leaves the queue with the idea or a blocked author, and reports with their reporter", async () => {
    await report(author, aboutNote);
    await blockMember(reader, "Insults people.");
    expect(await countReported()).toBe(0);
    expect(await openNoteReports()).toEqual([]);
    await unblockMember(reader.id);
    expect(await countReported()).toBe(1);

    await hideIdea(target.id, "This is an advert.");
    expect(await countReported()).toBe(0);
    await restoreIdea(target.id);
    expect(await countReported()).toBe(1);

    await blockMember(author, "Reports everything.");
    await unblockMember(author.id);
    expect(await countReported()).toBe(0);
  });
});

describe("demos", () => {
  it("only open inside our own frame", async () => {
    const open = (dest: string) =>
      getDemo(new Request("http://x/", { headers: { "sec-fetch-dest": dest } }), at({ slug }));
    const alone = await open("document");
    expect(alone.status).toBe(307);
    expect(alone.headers.get("location")).toBe(`/ideas/${slug}/demo`);
    expect(await alone.text()).toBe("");
    expect((await open("iframe")).status).toBe(200);
  });
});

describe("images", () => {
  it("come in two sizes that shared caches do not keep", async () => {
    const read = async (query: string) => {
      const response = await getImage(new Request(`http://x/${query}`), at({ id: target.images[0].id }));
      expect(response.headers.get("cache-control")).toMatch(/^private/);
      return (await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width;
    };
    expect(await read("")).toBe(1200);
    expect(await read("?size=small")).toBe(LIMITS.smallImage);
  });
});

describe("the daily limit", () => {
  it("stops a flood and passes after a day", async () => {
    const rows = Array.from({ length: LIMITS.ideasPerDay - 1 }, (_, index) => ({
      ...draft,
      id: `flood-${index}`,
      slug: `flood-${index}`,
      authorId: author.id,
    }));
    await db.insert(idea).values(rows);
    await expect(createIdea(author.id, draft)).rejects.toThrow(DailyLimitError);

    const yesterday = new Date(Date.now() - 25 * 60 * 60 * 1000);
    await db.update(idea).set({ createdAt: yesterday }).where(eq(idea.authorId, author.id));
    await expect(createIdea(author.id, draft)).resolves.toBeTruthy();
  });
});
