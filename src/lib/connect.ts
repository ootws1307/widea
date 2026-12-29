import { createHash, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user, verification } from "@/db/schema";
import { auth } from "./auth";
import { formatDate } from "./format";
import { getBlock } from "./moderation";
import { INSTALL_CODE_MINUTES, MAX_TOKEN_DAYS } from "./tokens";

/** Only a hash is stored, like for tokens. */
const identifier = (code: string) =>
  `install:${createHash("sha256").update(code).digest("hex")}`;

/**
 * A code that goes into the member's install command in place of a token. It is
 * worthless once used, so it may end up in a shell history.
 */
export async function createInstallCode(memberId: string) {
  const code = randomBytes(16).toString("hex");
  await db.insert(verification).values({
    id: randomUUID(),
    identifier: identifier(code),
    value: memberId,
    expiresAt: new Date(Date.now() + INSTALL_CODE_MINUTES * 60_000),
  });
  return code;
}

/** Trades a code for a new token. Returns null when it is unknown, used or expired. */
export async function redeemInstallCode(code: string) {
  // Deleting it is what claims it, so two requests cannot both succeed.
  const [claimed] = await db
    .delete(verification)
    .where(eq(verification.identifier, identifier(code)))
    .returning();
  if (!claimed || claimed.expiresAt < new Date()) return null;

  const member = await db.query.user.findFirst({
    where: eq(user.id, claimed.value),
    columns: { id: true },
  });
  if (!member || (await getBlock(member.id))) return null;

  const { key } = await auth.api.createApiKey({
    body: {
      userId: member.id,
      name: `Skills, ${formatDate(new Date())}`,
      expiresIn: MAX_TOKEN_DAYS * 60 * 60 * 24,
    },
  });
  return key;
}
