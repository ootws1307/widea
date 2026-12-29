import { readdir } from "node:fs/promises";
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getDemo } from "@/app/demos/[slug]/route";
import { GET as getImage } from "@/app/images/[id]/route";
import { db } from "@/db";
import { idea } from "@/db/schema";
import { ideaInput } from "@/lib/idea-input";
import { createIdea, deleteIdea, findIdeas, getIdea, popularTags, updateIdea } from "@/lib/ideas";
import { ImageError, readImage, storeImage } from "@/lib/images";
import { newMember } from "./members";

vi.mock("@/lib/session", () => ({ getMember: async () => null }));

const png = (width = 40, height = 20) =>
  sharp({ create: { width, height, channels: 3, background: "teal" } }).png().toBuffer();

function input(over: Partial<Parameters<typeof ideaInput.parse>[0] & object> = {}) {
  return ideaInput.parse({
    title: "Floating dock navigation",
    summary: "A navigation bar that shrinks into a dock while scrolling.",
    body: "The bar collapses into a small dock so content gets the space.",
    tags: ["Navigation Bar", "#mobile"],
    context: "Mobile website with long articles.",
    outcome: "worked",
    ...over,
  });
}

const slugs = async (filter: Parameters<typeof findIdeas>[0]) =>
  (await findIdeas(filter)).ideas.map((card) => card.slug);

let author: Awaited<ReturnType<typeof newMember>>;
let other: Awaited<ReturnType<typeof newMember>>;
beforeAll(async () => {
  await db.delete(idea);
  author = await newMember("designer");
  other = await newMember("visitor");
});

describe("input", () => {
  it("normalizes tags and drops duplicates", () => {
    expect(input({ tags: ["Navigation Bar", "navigation_bar", " #UI ", "--"] }).tags).toEqual([
      "navigation-bar",
      "ui",
    ]);
  });

  it("requires a tag and treats a blank demo as none", () => {
    expect(ideaInput.safeParse({ ...input(), tags: ["#"] }).success).toBe(false);
    expect(input({ demoHtml: "  " }).demoHtml).toBeNull();
  });
});

describe("search", () => {
  let dock: string, menu: string, toast: string;
  beforeAll(async () => {
    dock = await createIdea(author.id, input());
    menu = await createIdea(
      author.id,
      input({
        title: "Game menu buttons made of torn paper",
        summary: "Each button rips open when it gets focus.",
        body: "Works well for story games with a scrapbook look.",
        tags: ["game-ui", "menu", "buttons"],
      }),
    );
    toast = await createIdea(
      other.id,
      input({
        title: "Toast that grows from its cause",
        summary: "Notifications start at the button that triggered them.",
        body: "The eye is already there, so nobody misses the message.",
        tags: ["notifications", "motion"],
      }),
    );
  });

  it("ranks ideas that match more words first instead of requiring all", async () => {
    const found = await slugs({ q: "playful pixel game menu button styles" });
    expect(found[0]).toBe(menu);
    expect(found).toContain(toast);
    expect(found).not.toContain(dock);
  });

  it("finds words by prefix, by stem and inside tags", async () => {
    expect(await slugs({ q: "nav" })).toEqual([dock]);
    expect(await slugs({ q: "scrolls" })).toEqual([dock]);
    expect(await slugs({ q: "navigation-bar" })).toEqual([dock]);
  });

  it("survives search syntax, stop words and empty input", async () => {
    expect(await slugs({ q: "menu & ! <-> ('" })).toEqual([menu]);
    expect(await slugs({ q: "the" })).toEqual([]);
    expect(await slugs({ q: "!!!" })).toEqual([]);
    expect(await slugs({ q: "  " })).toHaveLength(3);
  });

  it("filters by any of the tags and by author", async () => {
    expect((await slugs({ tags: ["Menu", "motion"] })).sort()).toEqual([menu, toast].sort());
    expect(await slugs({ authorId: other.id })).toEqual([toast]);
    expect(await slugs({ tags: ["motion"], q: "menu" })).toEqual([]);
  });

  it("pages through results, newest first", async () => {
    const first = await findIdeas({ limit: 2 });
    expect(first.ideas.map((card) => card.slug)).toEqual([toast, menu]);
    expect(first.hasMore).toBe(true);
    const second = await findIdeas({ limit: 2, offset: 2 });
    expect(second.ideas.map((card) => card.slug)).toEqual([dock]);
    expect(second.hasMore).toBe(false);
  });

  it("counts tags", async () => {
    await createIdea(author.id, input({ title: "Another menu", tags: ["menu"] }));
    expect((await popularTags(1))[0]).toEqual({ tag: "menu", count: 2 });
  });
});

describe("images", () => {
  it("are re-encoded, resized and stripped of metadata", async () => {
    const upload = await sharp(await png(3200, 800))
      .jpeg()
      .withExif({ IFD0: { Copyright: "secret-location" } })
      .toBuffer();
    const { id, width, height } = await storeImage(upload);
    expect({ width, height }).toEqual({ width: 1600, height: 400 });

    for (const size of ["full", "small"] as const) {
      const metadata = await sharp((await readImage(id, size))!).metadata();
      expect(metadata.format).toBe("webp");
      expect(metadata.exif).toBeUndefined();
    }
  });

  it("keep their animation", async () => {
    const frames = await Promise.all(
      ["red", "blue"].map((background) =>
        sharp({ create: { width: 30, height: 10, channels: 3, background } }).png().toBuffer(),
      ),
    );
    const gif = await sharp(frames, { join: { animated: true } }).gif({ delay: [80, 80] }).toBuffer();
    const { id, width, height } = await storeImage(gif);
    expect({ width, height }).toEqual({ width: 30, height: 10 });
    for (const size of ["full", "small"] as const) {
      expect((await sharp((await readImage(id, size))!).metadata()).pages).toBe(2);
    }
  });

  it("reject SVG, junk and oversized files", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
    for (const file of [svg, Buffer.from("not an image"), Buffer.alloc(6 * 1024 * 1024)]) {
      await expect(storeImage(file)).rejects.toThrow(ImageError);
    }
  });

  it("cannot be used to read other files", async () => {
    expect(await readImage("../../etc/passwd", "full")).toBeNull();
    const response = await getImage(new Request("http://x"), {
      params: Promise.resolve({ id: "../../etc/passwd" }),
    });
    expect(response.status).toBe(404);
  });
});

describe("editing", () => {
  const files = () => readdir(process.env.UPLOAD_DIR!);

  it("keeps, drops and adds images, and cleans up files", async () => {
    const slug = await createIdea(author.id, input(), [await png(), await png(60, 60)]);
    const before = (await getIdea(slug))!.images;
    expect(before.map((image) => image.width)).toEqual([40, 60]);

    const updated = await updateIdea(author.id, slug, input({ title: "Changed title" }), {
      keep: [before[1].id],
      uploads: [await png(80, 80)],
    });
    expect(updated).toBe(true);
    const after = (await getIdea(slug))!;
    expect(after.title).toBe("Changed title");
    expect(after.images.map((image) => image.width)).toEqual([60, 80]);
    expect(await files()).not.toContain(`${before[0].id}.webp`);

    expect(await deleteIdea({ id: author.id, isModerator: false }, slug)).toBe(true);
    expect(await getIdea(slug)).toBeNull();
    expect(await files()).not.toContain(`${after.images[0].id}.webp`);
  });

  it("is only possible for the author", async () => {
    const slug = await createIdea(author.id, input());
    expect(await updateIdea(other.id, slug, input(), { keep: [], uploads: [] })).toBe(false);
    expect(await deleteIdea({ id: other.id, isModerator: false }, slug)).toBe(false);
    expect(await getIdea(slug)).not.toBeNull();
  });

  it("leaves nothing behind when one of the images is bad", async () => {
    const count = (await files()).length;
    await expect(
      createIdea(author.id, input({ title: "Half broken" }), [await png(), Buffer.from("junk")]),
    ).rejects.toThrow(ImageError);
    expect(await files()).toHaveLength(count);
    expect(await slugs({ q: "broken" })).toEqual([]);
  });
});

describe("demo", () => {
  it("is served in a sandbox without network access", async () => {
    const slug = await createIdea(author.id, input({ demoHtml: "<button>Hi</button>" }));
    const response = await getDemo(new Request("http://x"), { params: Promise.resolve({ slug }) });
    const policy = response.headers.get("content-security-policy")!;
    expect(policy).toMatch(/^sandbox allow-scripts;/);
    expect(policy).not.toContain("allow-same-origin");
    expect(policy).toContain("default-src 'none'");
    expect(await response.text()).toContain("<button>Hi</button>");
  });

  it("is a 404 for ideas without one", async () => {
    const slug = await createIdea(author.id, input());
    const response = await getDemo(new Request("http://x"), { params: Promise.resolve({ slug }) });
    expect(response.status).toBe(404);
  });
});
