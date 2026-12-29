import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { isModerator } from "@/lib/moderation";

/** The signed-in member of the current page request, or null. */
export const getMember = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session && { ...session.user, isModerator: isModerator(session.user.username) };
});
