import { randomInt } from "node:crypto";
import { auth } from "@/lib/auth";
import { signInWithGitHub } from "./github";

/** Signs a new member up and gives them a token. */
export async function newMember(login: string) {
  const id = randomInt(1e9);
  const { headers } = await signInWithGitHub({ id, login, email: `${login}-${id}@example.com` });
  const session = await auth.api.getSession({ headers });
  const { key } = await auth.api.createApiKey({ body: { name: "Test" }, headers });
  return { id: session!.user.id, username: session!.user.username, token: key, headers };
}
