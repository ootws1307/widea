import type { Idea, IdeaCard } from "./ideas";
import type { Stats } from "./stats";

export function apiError(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  return Response.json({ error: { code, message, ...(fields && { fields }) } }, { status });
}

export const ideaNotFound = () => apiError(404, "not_found", "There is no idea with this slug.");

/** Reads a request body, or returns null once it grows past `maxBytes`. */
export async function readBody(request: Request, maxBytes: number) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Parses a JSON body. Undefined means it was not JSON, null that it was too large. */
export async function readJson(request: Request): Promise<unknown> {
  const body = await readBody(request, 1024 * 1024);
  if (!body) return null;
  try {
    return JSON.parse(body.toString("utf8"));
  } catch {
    return undefined;
  }
}

export function absoluteUrl(path: string) {
  return new URL(path, process.env.BETTER_AUTH_URL).href;
}

const round = (value: number) => Math.round(value * 10) / 10;

export function apiRating(stats: Stats | null) {
  if (!stats) return null;
  return {
    count: stats.count,
    overall: round(stats.overall),
    creativity: round(stats.creativity),
    practicality: round(stats.practicality),
    result: round(stats.result),
  };
}

/** `viewer` is the member asking: agents should not recommend them their own ideas. */
export function apiIdea(idea: IdeaCard | Idea, viewer: { username: string }) {
  return {
    slug: idea.slug,
    title: idea.title,
    summary: idea.summary,
    tags: idea.tags,
    context: idea.context,
    outcome: idea.outcome,
    author: idea.author.username,
    yours: idea.author.username === viewer.username,
    rating: apiRating(idea.stats),
    hasEvidence: "hasEvidence" in idea ? idea.hasEvidence : idea.evidence !== null,
    hasDemo: "hasDemo" in idea ? idea.hasDemo : idea.demoHtml !== null,
    url: absoluteUrl(`/ideas/${idea.slug}`),
  };
}
