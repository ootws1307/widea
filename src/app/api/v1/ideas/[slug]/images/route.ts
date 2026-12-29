import { absoluteUrl, apiError, ideaNotFound, readBody } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { addImage, getIdea } from "@/lib/ideas";
import { ImageError } from "@/lib/images";
import { LIMITS } from "@/lib/limits";

/** Takes the image file itself as the request body. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/v1/ideas/[slug]/images">,
) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const idea = await getIdea((await params).slug);
  if (!idea) return ideaNotFound();
  if (idea.authorId !== auth.member.id) {
    return apiError(403, "not_yours", "Only the author can add images.");
  }

  const upload = await readBody(request, LIMITS.imageBytes);
  if (!upload) return apiError(413, "too_large", "Images can be up to 5 MB.");
  try {
    const { id } = await addImage(idea, upload);
    return Response.json({ url: absoluteUrl(`/images/${id}`) }, { status: 201 });
  } catch (error) {
    if (error instanceof ImageError) return apiError(400, "invalid", error.message);
    throw error;
  }
}
