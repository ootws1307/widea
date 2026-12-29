import { z } from "zod";
import { apiError, ideaNotFound, readJson } from "@/lib/api";
import { authenticateToken } from "@/lib/api-auth";
import { fieldErrors } from "@/lib/idea-input";
import { getIdea } from "@/lib/ideas";
import { findNote, reportIdea, reportInput, reportNote } from "@/lib/moderation";

const NOTE_AUTHOR = "Name the member who wrote the note, or leave this out.";
const input = reportInput.extend({
  noteAuthor: z.string(NOTE_AUTHOR).min(1, NOTE_AUTHOR).nullish(),
});

export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/v1/ideas/[slug]/report">,
) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  const idea = await getIdea((await params).slug);
  if (!idea) return ideaNotFound();

  const parsed = input.safeParse((await readJson(request)) ?? {});
  if (!parsed.success) {
    return apiError(400, "invalid", "Say what is wrong.", fieldErrors(parsed.error));
  }
  const { noteAuthor, ...report } = parsed.data;
  if (noteAuthor) {
    const note = await findNote(idea.id, noteAuthor);
    if (!note) return apiError(404, "not_found", "There is no note by this member.");
    if (!(await reportNote(note, auth.member.id, report))) {
      return apiError(403, "own_note", "Members cannot report their own notes.");
    }
  } else if (!(await reportIdea(idea, auth.member.id, report))) {
    return apiError(403, "own_idea", "Members cannot report their own ideas.");
  }
  return Response.json({ reported: true });
}
