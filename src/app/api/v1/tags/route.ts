import { authenticateToken } from "@/lib/api-auth";
import { popularTags } from "@/lib/ideas";

export async function GET(request: Request) {
  const auth = await authenticateToken(request);
  if ("response" in auth) return auth.response;

  return Response.json({ tags: await popularTags(200) });
}
