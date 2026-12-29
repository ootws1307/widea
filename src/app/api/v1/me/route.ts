import { authenticateToken } from "@/lib/api-auth";

/** Lets a skill check that its token works and whose it is. */
export async function GET(request: Request) {
  const result = await authenticateToken(request);
  if ("response" in result) return result.response;

  const { username, name } = result.member;
  return Response.json({ username, name });
}
