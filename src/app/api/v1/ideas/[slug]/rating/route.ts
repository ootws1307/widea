import { apiError, apiRating, ideaNotFound, readJson } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { fieldErrors } from "@/lib/idea-input";
import { getIdea } from "@/lib/ideas";
import { rateIdea, ratingInput } from "@/lib/ratings";

export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/v1/ideas/[slug]/rating">,
) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const { slug } = await params;
  const idea = await getIdea(slug);
  if (!idea) return ideaNotFound();

  const parsed = ratingInput.safeParse((await readJson(request)) ?? {});
  if (!parsed.success) {
    return apiError(400, "invalid", "Rate all three metrics.", fieldErrors(parsed.error));
  }
  if (!(await rateIdea(idea, auth.member.id, parsed.data))) {
    return apiError(403, "own_idea", "Members cannot rate their own ideas.");
  }
  return Response.json({
    yourRating: parsed.data,
    rating: apiRating((await getIdea(slug))!.stats),
  });
}
