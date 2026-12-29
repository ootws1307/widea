import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { POST as postImage } from "@/app/api/v1/ideas/[slug]/images/route";
import { PUT as putRating } from "@/app/api/v1/ideas/[slug]/rating/route";
import { GET as getOne } from "@/app/api/v1/ideas/[slug]/route";
import { GET as getMany, POST as postIdea } from "@/app/api/v1/ideas/route";
import { GET as getTags } from "@/app/api/v1/tags/route";
import { newMember } from "./members";

type Member = Awaited<ReturnType<typeof newMember>>;

function call(member: Member | null, path: string, method = "GET", body?: BodyInit) {
  return new Request(`http://localhost:3000/api/v1${path}`, {
    method,
    body,
    headers: member ? { authorization: `Bearer ${member.token}` } : {},
  });
}
const at = (slug: string) => ({ params: Promise.resolve({ slug }) });

const draft = {
  title: "Radial inventory wheel",
  summary: "Hold a key and flick the mouse to pick an item.",
  body: "Direction is easier to remember than position in a list.",
  tags: ["Inventory", "game-ui"],
  demoHtml: "<p>wheel</p>",
};

async function publish(member: Member, over: object = {}) {
  const response = await postIdea(
    call(member, "/ideas", "POST", JSON.stringify({ ...draft, ...over })),
  );
  return { status: response.status, body: await response.json() };
}

let author: Member, reader: Member;
beforeAll(async () => {
  author = await newMember("api-author");
  reader = await newMember("api-reader");
});

describe("ideas API", () => {
  it("needs a token everywhere", async () => {
    const { body } = await publish(author);
    const responses = await Promise.all([
      getMany(call(null, "/ideas")),
      postIdea(call(null, "/ideas", "POST", JSON.stringify(draft))),
      getOne(call(null, "/x"), at(body.slug)),
      postImage(call(null, "/x", "POST", "x"), at(body.slug)),
      putRating(call(null, "/x", "PUT", "{}"), at(body.slug)),
      getTags(call(null, "/tags")),
    ]);
    expect(responses.map((response) => response.status)).toEqual(Array(6).fill(401));
  });

  it("publishes, finds and returns an idea", async () => {
    const { status, body } = await publish(author, { title: "Compass inventory ring" });
    expect(status).toBe(201);
    expect(body).toMatchObject({
      author: "api-author",
      tags: ["inventory", "game-ui"],
      hasDemo: true,
      rating: null,
      yours: true,
      url: `http://localhost:3000/ideas/${body.slug}`,
    });

    const found = await getMany(call(reader, "/ideas?q=compass%20picker&tag=Inventory&tag=nope"));
    const list = await found.json();
    expect(list.ideas.map((idea: { slug: string }) => idea.slug)).toEqual([body.slug]);
    expect(list.ideas[0]).not.toHaveProperty("body");
    expect(list.ideas[0].yours).toBe(false);

    const full = await (await getOne(call(reader, "/x"), at(body.slug))).json();
    expect(full).toMatchObject({ body: draft.body, demoHtml: "<p>wheel</p>", yourRating: null });
    expect(JSON.stringify(full)).not.toContain("@example.com");
  });

  it("explains which fields are wrong", async () => {
    const { status, body } = await publish(author, { title: "Hm", tags: [] });
    expect(status).toBe(400);
    expect(body.error.fields).toEqual({
      title: "Use 5 to 100 characters.",
      tags: "Add 1 to 8 tags.",
    });
    const junk = await postIdea(call(author, "/ideas", "POST", "not json"));
    expect(junk.status).toBe(400);
    expect((await getMany(call(author, "/ideas?limit=999"))).status).toBe(400);
  });

  it("refuses bodies that are too large", async () => {
    const huge = "x".repeat(1024 * 1024 + 1);
    expect((await postIdea(call(author, "/ideas", "POST", huge))).status).toBe(413);
  });

  it("answers 404 for unknown ideas", async () => {
    expect((await getOne(call(reader, "/x"), at("nope"))).status).toBe(404);
  });

  it("takes images from the author only, up to four", async () => {
    const { body } = await publish(author);
    const file = new Uint8Array(
      await sharp({ create: { width: 9, height: 9, channels: 3, background: "red" } }).png().toBuffer(),
    );
    const send = (member: Member) => postImage(call(member, "/x", "POST", file), at(body.slug));

    expect((await send(reader)).status).toBe(403);
    for (let i = 0; i < 4; i++) expect((await send(author)).status).toBe(201);
    expect((await send(author)).status).toBe(400);
    const full = await (await getOne(call(reader, "/x"), at(body.slug))).json();
    expect(full.images).toHaveLength(4);
  });
});

describe("rating API", () => {
  const rate = (member: Member, slug: string, scores: object) =>
    putRating(call(member, "/x", "PUT", JSON.stringify(scores)), at(slug));

  it("keeps one rating per member and lets them change it", async () => {
    const { body } = await publish(author);
    await rate(reader, body.slug, { creativity: 1, practicality: 1, result: 1 });
    const response = await rate(reader, body.slug, { creativity: 5, practicality: 4, result: 3 });

    expect(await response.json()).toEqual({
      yourRating: { creativity: 5, practicality: 4, result: 3 },
      rating: { count: 1, overall: 4, creativity: 5, practicality: 4, result: 3 },
    });
    const full = await (await getOne(call(reader, "/x"), at(body.slug))).json();
    expect(full.yourRating).toEqual({ creativity: 5, practicality: 4, result: 3 });
  });

  it("rejects the author's own rating and values out of range", async () => {
    const { body } = await publish(author);
    const good = { creativity: 5, practicality: 5, result: 5 };
    expect((await rate(author, body.slug, good)).status).toBe(403);
    expect((await rate(reader, body.slug, { ...good, result: 6 })).status).toBe(400);
    expect((await rate(reader, body.slug, { ...good, result: 2.5 })).status).toBe(400);
    expect((await rate(reader, body.slug, { creativity: 5 })).status).toBe(400);
  });
});
