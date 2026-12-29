import { apiError, ideaNotFound, readJson } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { fieldErrors } from "@/lib/idea-input";
import { getIdea } from "@/lib/ideas";
import { reportIdea, reportInput } from "@/lib/moderation";

export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/v1/ideas/[slug]/report">,
) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const idea = await getIdea((await params).slug);
  if (!idea) return ideaNotFound();

  const parsed = reportInput.safeParse((await readJson(request)) ?? {});
  if (!parsed.success) {
    return apiError(400, "invalid", "Say what is wrong.", fieldErrors(parsed.error));
  }
  if (!(await reportIdea(idea, auth.member.id, parsed.data))) {
    return apiError(403, "own_idea", "Members cannot report their own ideas.");
  }
  return Response.json({ reported: true });
}
