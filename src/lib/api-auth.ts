import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { apiError } from "@/lib/api";
import { auth } from "@/lib/auth";
import { getBlock } from "@/lib/moderation";

export type ApiMember = { id: string; username: string; name: string };

/**
 * Resolves the member behind the `Authorization: Bearer widea_…` header.
 * Returns a ready error response when the token is missing, wrong, revoked,
 * expired or over its rate limit, or its member is blocked.
 */
export async function authenticateToken(
  request: Request,
): Promise<{ member: ApiMember } | { response: Response }> {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) {
    return unauthorized("Send your widea token as `Authorization: Bearer <token>`.");
  }

  const result = await auth.api.verifyApiKey({ body: { key: token } });
  if (!result.valid || !result.key) {
    if (result.error?.code === "RATE_LIMITED") return rateLimited(result.error);
    return unauthorized("This token is invalid, expired or revoked.");
  }

  const member = await db.query.user.findFirst({
    where: eq(user.id, result.key.referenceId),
    columns: { id: true, username: true, name: true },
  });
  if (!member) return unauthorized("This token is invalid, expired or revoked.");
  if (await getBlock(member.id)) {
    return { response: apiError(403, "blocked", "This account is blocked.") };
  }
  return { member };
}

function unauthorized(message: string) {
  const response = apiError(401, "unauthorized", message);
  response.headers.set("WWW-Authenticate", "Bearer");
  return { response };
}

function rateLimited(error: object) {
  const waitMs =
    (error as { details?: { tryAgainIn?: number } }).details?.tryAgainIn ?? 60_000;
  const seconds = Math.max(1, Math.ceil(waitMs / 1000));
  const response = apiError(
    429,
    "rate_limited",
    `Too many requests. Try again in ${seconds} seconds.`,
  );
  response.headers.set("Retry-After", String(seconds));
  return { response };
}
