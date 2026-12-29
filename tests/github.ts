import { vi } from "vitest";
import { auth } from "@/lib/auth";

type GitHubProfile = { id: number; login: string; name?: string; email: string };

const BASE = "http://localhost:3000";

/** Runs the real OAuth flow with GitHub's three endpoints stubbed. */
export async function signInWithGitHub(profile: GitHubProfile) {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === "https://github.com/login/oauth/access_token") {
      return Response.json({ access_token: "gho_test", token_type: "bearer", scope: "read:user" });
    }
    if (url === "https://api.github.com/user") {
      return Response.json({
        name: null,
        avatar_url: `https://avatars.githubusercontent.com/u/${profile.id}`,
        ...profile,
      });
    }
    if (url === "https://api.github.com/user/emails") {
      return Response.json([{ email: profile.email, primary: true, verified: true }]);
    }
    throw new Error(`Unexpected request to ${url}`);
  });

  try {
    const start = await auth.handler(
      new Request(`${BASE}/api/auth/sign-in/social`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE },
        body: JSON.stringify({ provider: "github", callbackURL: "/" }),
      }),
    );
    const { url } = (await start.json()) as { url: string };
    const callback = await auth.handler(
      new Request(
        `${BASE}/api/auth/callback/github?code=test&state=${new URL(url).searchParams.get("state")}`,
        { headers: { cookie: cookiesFrom(start) } },
      ),
    );
    return {
      authorizeUrl: new URL(url),
      location: callback.headers.get("location"),
      headers: new Headers({ cookie: cookiesFrom(callback) }),
    };
  } finally {
    vi.unstubAllGlobals();
  }
}

function cookiesFrom(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}
