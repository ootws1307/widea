import { absoluteUrl, apiIdea, ideaNotFound } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { getIdea } from "@/lib/ideas";
import { getRating } from "@/lib/ratings";

export async function GET(request: Request, { params }: RouteContext<"/api/v1/ideas/[slug]">) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const idea = await getIdea((await params).slug);
  if (!idea) return ideaNotFound();

  return Response.json({
    ...apiIdea(idea, auth.member),
    body: idea.body,
    images: idea.images.map((image) => absoluteUrl(`/images/${image.id}`)),
    demoHtml: idea.demoHtml,
    yourRating: await getRating(idea.id, auth.member.id),
  });
}
