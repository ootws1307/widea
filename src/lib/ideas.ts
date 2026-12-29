import { randomUUID } from "node:crypto";
import { and, arrayOverlaps, asc, count, desc, eq, gt, ne, type SQL, sql } from "drizzle-orm";
import { db } from "@/db";
import { idea, ideaImage, user } from "@/db/schema";
import { type IdeaInput, normalizeTag } from "./idea-input";
import { ImageError, removeImages, type StoredImage, storeImage } from "./images";
import { LIMITS } from "./limits";
import type { Sort } from "./metrics";
import type { Outcome } from "./outcomes";
import { ideaStats, type Stats, UNRATED_SCORE } from "./stats";
import { isPublic, type Viewer, visibleTo } from "./visibility";

export type Author = { username: string; name: string; image: string | null };

export type IdeaCard = {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  context: string;
  createdAt: Date;
  outcome: Outcome;
  hasEvidence: boolean;
  hasDemo: boolean;
  hidden: boolean;
  author: Author;
  cover: StoredImage | null;
  stats: Stats | null;
};

export type IdeaFilter = {
  q?: string;
  /** Matches ideas that carry any of these tags. */
  tags?: string[];
  authorId?: string;
  /** Leaves out the idea with this slug. */
  except?: string;
  /** Adds the ideas that only this person may see. */
  viewer?: Viewer | null;
  sort?: Sort;
  limit?: number;
  offset?: number;
};

const statFields = {
  count: ideaStats.count,
  creativity: ideaStats.creativity,
  practicality: ideaStats.practicality,
  result: ideaStats.result,
  overall: ideaStats.overall,
};

const cardColumns = {
  slug: idea.slug,
  title: idea.title,
  summary: idea.summary,
  tags: idea.tags,
  context: idea.context,
  createdAt: idea.createdAt,
  outcome: idea.outcome,
  hasEvidence: sql<boolean>`${idea.evidence} is not null`,
  hasDemo: sql<boolean>`${idea.demoHtml} is not null`,
  hidden: sql<boolean>`${idea.hiddenAt} is not null`,
  username: user.username,
  authorName: user.name,
  authorImage: user.image,
  coverId: ideaImage.id,
  coverWidth: ideaImage.width,
  coverHeight: ideaImage.height,
  ...statFields,
};

export async function findIdeas(filter: IdeaFilter) {
  const { q, tags = [], authorId, limit = 24, offset = 0 } = filter;
  const query = q?.trim() ? searchQuery(q) : undefined;
  if (query === null) return { ideas: [], hasMore: false };

  const sort = filter.sort ?? (query ? "relevance" : "new");
  const newest = [desc(idea.createdAt), asc(idea.id)];
  const best = (score: SQL.Aliased) => [
    desc(sql`coalesce(${score}, ${UNRATED_SCORE})`),
    sql`${ideaStats.count} desc nulls last`,
    ...newest,
  ];
  const order: Record<Sort, SQL[]> = {
    relevance: query
      ? [desc(sql`ts_rank(${idea.search}, ${query})`), ...best(ideaStats.overallScore)]
      : newest,
    new: newest,
    top: best(ideaStats.overallScore),
    creativity: best(ideaStats.creativityScore),
    practicality: best(ideaStats.practicalityScore),
    result: best(ideaStats.resultScore),
  };

  const rows = await selectCards()
    .where(
      and(
        visibleTo(filter.viewer),
        query ? sql`${idea.search} @@ ${query}` : undefined,
        tags.length ? arrayOverlaps(idea.tags, tags.map(normalizeTag)) : undefined,
        authorId ? eq(idea.authorId, authorId) : undefined,
        filter.except ? ne(idea.slug, filter.except) : undefined,
      ),
    )
    .orderBy(...order[sort])
    .limit(limit + 1)
    .offset(offset);

  return { ideas: rows.slice(0, limit).map(toCard), hasMore: rows.length > limit };
}

function selectCards() {
  return db
    .select(cardColumns)
    .from(idea)
    .innerJoin(user, eq(user.id, idea.authorId))
    .leftJoin(ideaImage, and(eq(ideaImage.ideaId, idea.id), eq(ideaImage.position, 0)))
    .leftJoin(ideaStats, eq(ideaStats.ideaId, idea.id));
}

function toCard(row: Awaited<ReturnType<typeof selectCards>>[number]): IdeaCard {
  const { slug, title, summary, tags, context, createdAt, outcome, hasEvidence, hasDemo } = row;
  return {
    slug,
    title,
    summary,
    tags,
    context,
    createdAt,
    outcome,
    hasEvidence,
    hasDemo,
    hidden: row.hidden,
    author: { username: row.username, name: row.authorName, image: row.authorImage },
    cover: row.coverId
      ? { id: row.coverId, width: row.coverWidth!, height: row.coverHeight! }
      : null,
    stats: toStats(row),
  };
}

function toStats(row: { [K in keyof Stats]: number | null }): Stats | null {
  const { count, creativity, practicality, result, overall } = row;
  return count ? ({ count, creativity, practicality, result, overall } as Stats) : null;
}

/**
 * Any of the words may match, and ranking puts the ideas that match most of
 * them first. Requiring all words would leave longer searches empty. Words of
 * three letters or more also match as prefixes, so "nav" finds "navbar".
 */
function searchQuery(q: string) {
  const words = q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 40);
  if (!words) return null;
  const terms = words.map((word) => (word.length > 2 ? `${word}:*` : word));
  return sql`to_tsquery('english', ${terms.join(" | ")})`;
}

/** Without a viewer, only finds ideas that everyone may see. */
export async function getIdea(slug: string, viewer?: Viewer | null) {
  const [row] = await db
    .select({ idea, author: user, ...statFields })
    .from(idea)
    .innerJoin(user, eq(user.id, idea.authorId))
    .leftJoin(ideaStats, eq(ideaStats.ideaId, idea.id))
    .where(and(eq(idea.slug, slug), visibleTo(viewer)));
  if (!row) return null;

  const images = await db
    .select({ id: ideaImage.id, width: ideaImage.width, height: ideaImage.height })
    .from(ideaImage)
    .where(eq(ideaImage.ideaId, row.idea.id))
    .orderBy(asc(ideaImage.position));

  const { id, authorId, title, summary, body, tags, demoHtml, createdAt, updatedAt } = row.idea;
  const { context, outcome, evidence, hiddenAt, hiddenReason } = row.idea;
  const { username, name, image } = row.author;
  return {
    id,
    slug,
    authorId,
    title,
    summary,
    body,
    tags,
    context,
    outcome,
    evidence,
    demoHtml,
    createdAt,
    updatedAt,
    hidden: hiddenAt && { at: hiddenAt, reason: hiddenReason ?? "" },
    images,
    author: { username, name, image } satisfies Author,
    stats: toStats(row),
  };
}

export type Idea = NonNullable<Awaited<ReturnType<typeof getIdea>>>;

/** Ideas on the same subject, to compare approaches: closest title and tags first. */
export async function similarIdeas({ slug, title, tags }: Pick<Idea, "slug" | "title" | "tags">) {
  const { ideas } = await findIdeas({
    q: `${title} ${tags.join(" ")}`,
    tags,
    except: slug,
    limit: 3,
  });
  return ideas;
}

export async function popularTags(limit: number) {
  const tag = sql<string>`tag`;
  return db
    .select({ tag, count: sql<number>`count(*)::int` })
    .from(sql`${idea}, unnest(${idea.tags}) as tag`)
    .where(isPublic)
    .groupBy(tag)
    .orderBy(sql`count(*) desc`, tag)
    .limit(limit);
}

/** Whether this person may see the idea an image belongs to. */
export async function canSeeImage(imageId: string, viewer?: Viewer | null) {
  const rows = await db
    .select({ id: ideaImage.id })
    .from(ideaImage)
    .innerJoin(idea, eq(idea.id, ideaImage.ideaId))
    .where(and(eq(ideaImage.id, imageId), visibleTo(viewer)));
  return rows.length > 0;
}

export class DailyLimitError extends Error {
  constructor() {
    super(`You can share up to ${LIMITS.ideasPerDay} ideas a day. Come back tomorrow for more.`);
  }
}

export async function createIdea(authorId: string, input: IdeaInput, uploads: Buffer[] = []) {
  if (uploads.length > LIMITS.images) throw tooManyImages();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ today }] = await db
    .select({ today: count() })
    .from(idea)
    .where(and(eq(idea.authorId, authorId), gt(idea.createdAt, dayAgo)));
  if (today >= LIMITS.ideasPerDay) throw new DailyLimitError();

  const id = randomUUID();
  const slug = `${slugify(input.title)}-${id.slice(0, 6)}`;

  await withStoredImages(uploads, (stored) =>
    db.transaction(async (tx) => {
      await tx.insert(idea).values({ id, slug, authorId, ...input });
      if (stored.length) {
        await tx
          .insert(ideaImage)
          .values(stored.map((image, position) => ({ ...image, ideaId: id, position })));
      }
    }),
  );
  return slug;
}

/** Returns false when the idea does not exist or belongs to someone else. */
export async function updateIdea(
  authorId: string,
  slug: string,
  input: IdeaInput,
  images: { keep: string[]; uploads: Buffer[] },
) {
  const current = await getIdea(slug, { id: authorId, isModerator: false });
  if (!current || current.authorId !== authorId) return false;

  const kept = current.images.filter(({ id }) => images.keep.includes(id));
  const dropped = current.images.filter(({ id }) => !images.keep.includes(id));
  if (kept.length + images.uploads.length > LIMITS.images) throw tooManyImages();

  await withStoredImages(images.uploads, (stored) =>
    db.transaction(async (tx) => {
      await tx.update(idea).set({ ...input, updatedAt: new Date() }).where(eq(idea.id, current.id));
      await tx.delete(ideaImage).where(eq(ideaImage.ideaId, current.id));
      const next = [...kept, ...stored];
      if (next.length) {
        await tx
          .insert(ideaImage)
          .values(next.map((image, position) => ({ ...image, ideaId: current.id, position })));
      }
    }),
  );
  await removeImages(dropped.map(({ id }) => id));
  return true;
}

/** For the author and for moderators. Returns false for anyone else. */
export async function deleteIdea(viewer: Viewer, slug: string) {
  const current = await getIdea(slug, viewer);
  if (!current || !(viewer.isModerator || current.authorId === viewer.id)) return false;
  await db.delete(idea).where(eq(idea.id, current.id));
  await removeImages(current.images.map(({ id }) => id));
  return true;
}

export async function addImage(current: Idea, upload: Buffer) {
  if (current.images.length >= LIMITS.images) throw tooManyImages();
  const position = current.images.length;
  return withStoredImages([upload], async ([image]) => {
    await db.insert(ideaImage).values({ ...image, ideaId: current.id, position });
    return image;
  });
}

/** Files are written first, so they are taken back if the database refuses. */
async function withStoredImages<T>(
  uploads: Buffer[],
  save: (images: StoredImage[]) => Promise<T>,
) {
  const stored: StoredImage[] = [];
  try {
    for (const upload of uploads) stored.push(await storeImage(upload));
    return await save(stored);
  } catch (error) {
    await removeImages(stored.map(({ id }) => id));
    throw error;
  }
}

function tooManyImages() {
  return new ImageError(`An idea can have up to ${LIMITS.images} images.`);
}

function slugify(title: string) {
  const slug = title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return slug || "idea";
}
