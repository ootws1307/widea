import { z } from "zod";
import { apiError, apiIdea, readJson } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { fieldErrors, ideaInput } from "@/lib/idea-input";
import { createIdea, DailyLimitError, findIdeas, getIdea } from "@/lib/ideas";
import { SORTS } from "@/lib/metrics";

const query = z.object({
  q: z.string().max(500).optional(),
  tag: z.array(z.string()).max(20),
  sort: z.enum(SORTS).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

export async function GET(request: Request) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const params = new URL(request.url).searchParams;
  const parsed = query.safeParse({ ...Object.fromEntries(params), tag: params.getAll("tag") });
  if (!parsed.success) {
    return apiError(400, "invalid", "Check the query parameters.", fieldErrors(parsed.error));
  }

  const { tag: tags, ...filter } = parsed.data;
  const { ideas, hasMore } = await findIdeas({ ...filter, tags });
  return Response.json({ ideas: ideas.map((idea) => apiIdea(idea, auth.member)), hasMore });
}

export async function POST(request: Request) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const body = await readJson(request);
  if (body === null) return apiError(413, "too_large", "The request is too large.");
  const parsed = ideaInput.safeParse(body ?? {});
  if (!parsed.success) {
    return apiError(400, "invalid", "Some fields need fixing.", fieldErrors(parsed.error));
  }

  try {
    const slug = await createIdea(auth.member.id, parsed.data);
    return Response.json(apiIdea((await getIdea(slug))!, auth.member), { status: 201 });
  } catch (error) {
    if (error instanceof DailyLimitError) return apiError(429, "daily_limit", error.message);
    throw error;
  }
}
