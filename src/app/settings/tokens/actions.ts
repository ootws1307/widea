"use server";

import { isAPIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { MAX_TOKEN_NAME_LENGTH, TOKEN_DAYS } from "@/lib/tokens";

export type CreateTokenState = {
  created?: { id: string; token: string };
  error?: string;
};

export async function createToken(
  _previous: CreateTokenState,
  form: FormData,
): Promise<CreateTokenState> {
  const name = String(form.get("name") ?? "").trim();
  const days = Number(form.get("days"));
  if (!name || name.length > MAX_TOKEN_NAME_LENGTH) {
    return { error: `Give the token a name of up to ${MAX_TOKEN_NAME_LENGTH} characters.` };
  }
  if (!TOKEN_DAYS.some((option) => option === days)) {
    return { error: "Choose one of the listed expiry options." };
  }

  try {
    const created = await auth.api.createApiKey({
      body: { name, expiresIn: days * 60 * 60 * 24 },
      headers: await headers(),
    });
    revalidatePath("/settings/tokens");
    return { created: { id: created.id, token: created.key } };
  } catch (error) {
    if (isAPIError(error) && error.status === "UNAUTHORIZED") {
      return { error: "Your session has ended. Sign in again to create a token." };
    }
    throw error;
  }
}

export async function revokeToken(keyId: string) {
  await auth.api.deleteApiKey({ body: { keyId }, headers: await headers() });
  revalidatePath("/settings/tokens");
}
