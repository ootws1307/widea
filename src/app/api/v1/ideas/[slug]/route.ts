import { absoluteUrl, apiIdea, ideaNotFound } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { getIdea, similarIdeas } from "@/lib/ideas";
import { getRating, ratingNotes } from "@/lib/ratings";

export async function GET(request: Request, { params }: RouteContext<"/api/v1/ideas/[slug]">) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const idea = await getIdea((await params).slug);
  if (!idea) return ideaNotFound();

  const [notes, similar, yourRating] = await Promise.all([
    ratingNotes(idea.id),
    similarIdeas(idea),
    getRating(idea.id, auth.member.id),
  ]);
  return Response.json({
    ...apiIdea(idea, auth.member),
    body: idea.body,
    evidence: idea.evidence,
    images: idea.images.map((image) => absoluteUrl(`/images/${image.id}`)),
    demoHtml: idea.demoHtml,
    yourRating,
    notes: notes.map(({ username, creativity, practicality, result, note, date }) => ({
      author: username,
      creativity,
      practicality,
      result,
      note,
      date,
    })),
    similar: similar.map((other) => apiIdea(other, auth.member)),
  });
}
