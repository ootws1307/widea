"use server";

import { createInstallCode } from "@/lib/connect";
import { getMember } from "@/lib/session";

/** Returns null when nobody is signed in: the command then asks for a token. */
export async function newInstallCode() {
  const member = await getMember();
  return member && createInstallCode(member.id);
}
