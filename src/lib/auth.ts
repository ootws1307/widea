import { apiKey } from "@better-auth/api-key";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getBlock } from "@/lib/moderation";
import { DEFAULT_TOKEN_DAYS, MAX_TOKEN_DAYS, TOKEN_PREFIX } from "@/lib/tokens";

const DAY_IN_SECONDS = 60 * 60 * 24;

export const auth = betterAuth({
  appName: "widea",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  user: {
    additionalFields: {
      // Not `input: false`: that would also drop the value mapped from GitHub.
      // Members cannot set it because /update-user is disabled below.
      username: { type: "string", required: true, unique: true },
    },
  },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      mapProfileToUser: (profile) => ({ username: profile.login.toLowerCase() }),
    },
  },
  account: { encryptOAuthTokens: true },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: { ...user, username: await freeUsername(String(user.username)) },
        }),
      },
    },
    session: {
      create: {
        before: async (session) => {
          if (await getBlock(session.userId)) {
            throw new APIError("FORBIDDEN", { code: "account_blocked" });
          }
        },
      },
    },
  },
  onAPIError: { errorURL: "/sign-in-error" },
  // Names and avatars come from GitHub, and a token's expiry is fixed when it
  // is created, so members get no endpoint to change either.
  disabledPaths: ["/update-user", "/api-key/update"],
  plugins: [
    apiKey({
      defaultPrefix: TOKEN_PREFIX,
      requireName: true,
      startingCharactersConfig: { charactersLength: TOKEN_PREFIX.length + 6 },
      keyExpiration: {
        defaultExpiresIn: DEFAULT_TOKEN_DAYS * DAY_IN_SECONDS,
        maxExpiresIn: MAX_TOKEN_DAYS,
      },
      // The plugin's own default is 10 requests a day; one agent search takes several.
      rateLimit: { timeWindow: 60_000, maxRequests: 120 },
    }),
    nextCookies(), // must stay last: it copies cookies set by the others
  ],
});

/**
 * GitHub logins can be renamed and then reused by someone else, so a login that
 * is free on GitHub may still belong to an older member here.
 */
async function freeUsername(login: string) {
  const taken = await db.query.user.findFirst({
    where: eq(schema.user.username, login),
    columns: { id: true },
  });
  return taken ? `${login}-${crypto.randomUUID().slice(0, 8)}` : login;
}
