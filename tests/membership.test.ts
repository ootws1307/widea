import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { GET as getMe } from "@/app/api/v1/me/route";
import { db } from "@/db";
import { account, apikey, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { signInWithGitHub } from "./github";

function member(login: string) {
  const id = randomInt(1e9);
  return signInWithGitHub({ id, login, email: `${login}-${id}@example.com` });
}

function me(token?: string) {
  return getMe(
    new Request("http://localhost:3000/api/v1/me", {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }),
  );
}

const DAY = 60 * 60 * 24;

describe("GitHub sign-in", () => {
  it("creates a member with their GitHub username", async () => {
    const { authorizeUrl, location, headers } = await member("Ada");

    expect(authorizeUrl.origin).toBe("https://github.com");
    expect(authorizeUrl.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/auth/callback/github",
    );
    expect(location).toBe("/");
    const session = await auth.api.getSession({ headers });
    expect(session?.user).toMatchObject({ username: "ada", name: "Ada" });
  });

  it("does not store the GitHub access token in plain text", async () => {
    const { headers } = await member("grace");
    const session = await auth.api.getSession({ headers });
    const [stored] = await db
      .select()
      .from(account)
      .where(eq(account.userId, session!.user.id));

    expect(stored.accessToken).toBeTruthy();
    expect(stored.accessToken).not.toContain("gho_test");
  });

  it("keeps the same member across sign-ins", async () => {
    const profile = { id: 9001, login: "linus", email: "linus@example.com" };
    const first = await auth.api.getSession(await signInWithGitHub(profile));
    const second = await auth.api.getSession(await signInWithGitHub(profile));

    expect(first?.user.id).toBeTruthy();
    expect(second?.user.id).toBe(first?.user.id);
  });

  it("lets a new GitHub account join when an older member holds its login", async () => {
    await member("reused");
    const { headers } = await member("reused");
    const session = await auth.api.getSession({ headers });

    expect(session?.user.username).toMatch(/^reused-[0-9a-f]{8}$/);
  });
});

describe("tokens", () => {
  it("identify their owner and are stored only as a hash", async () => {
    const { headers } = await member("margaret");
    const created = await auth.api.createApiKey({
      body: { name: "Laptop", expiresIn: 30 * DAY },
      headers,
    });

    expect(created.key).toMatch(/^widea_[A-Za-z]{64}$/);
    const response = await me(created.key);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ username: "margaret", name: "margaret" });

    const [stored] = await db.select().from(apikey).where(eq(apikey.id, created.id));
    expect(stored.key).not.toBe(created.key);
    expect(stored.start).toBe(created.key.slice(0, 12));
  });

  it("are rejected when missing, unknown, revoked or expired", async () => {
    const { headers } = await member("katherine");
    const revoked = await auth.api.createApiKey({ body: { name: "Old" }, headers });
    await auth.api.deleteApiKey({ body: { keyId: revoked.id }, headers });
    const expired = await auth.api.createApiKey({ body: { name: "Expired" }, headers });
    await db
      .update(apikey)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(apikey.id, expired.id));

    for (const token of [undefined, "widea_nope", revoked.key, expired.key]) {
      const response = await me(token);
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("unauthorized");
    }
  });

  it("stop working when their owner is gone", async () => {
    const { headers } = await member("leaver");
    const session = await auth.api.getSession({ headers });
    const { key } = await auth.api.createApiKey({ body: { name: "Laptop" }, headers });
    await db.delete(user).where(eq(user.id, session!.user.id));

    expect((await me(key)).status).toBe(401);
  });

  it("answer 429 with a retry time once over the rate limit", async () => {
    const { headers } = await member("busy");
    const created = await auth.api.createApiKey({ body: { name: "Loop" }, headers });
    await db
      .update(apikey)
      .set({ requestCount: 120, lastRequest: new Date() })
      .where(eq(apikey.id, created.id));

    const response = await me(created.key);
    expect(response.status).toBe(429);
    const wait = Number(response.headers.get("retry-after"));
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(60);
  });

  it("cannot be revoked by another member", async () => {
    const owner = await member("owner");
    const other = await member("other");
    const created = await auth.api.createApiKey({
      body: { name: "Mine" },
      headers: owner.headers,
    });

    await expect(
      auth.api.deleteApiKey({ body: { keyId: created.id }, headers: other.headers }),
    ).rejects.toThrow();
    expect((await me(created.key)).status).toBe(200);
  });

  it("need a session to be created, and a token does not count as one", async () => {
    const { headers } = await member("nested");
    const { key } = await auth.api.createApiKey({ body: { name: "First" }, headers });

    await expect(
      auth.api.createApiKey({
        body: { name: "Second" },
        headers: new Headers({ "x-api-key": key, authorization: `Bearer ${key}` }),
      }),
    ).rejects.toThrow();
  });
});

describe("closed endpoints", () => {
  it.each(["/update-user", "/api-key/update"])("%s is not reachable", async (path) => {
    const { headers } = await member("sneaky");
    headers.set("content-type", "application/json");
    headers.set("origin", "http://localhost:3000");
    const response = await auth.handler(
      new Request(`http://localhost:3000/api/auth${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ name: "Someone else" }),
      }),
    );

    expect(response.status).toBe(404);
  });
});
