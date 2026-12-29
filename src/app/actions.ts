"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export async function signIn(returnTo: string) {
  const { url } = await auth.api.signInSocial({
    body: { provider: "github", callbackURL: localPath(returnTo) },
    headers: await headers(),
  });
  if (!url) throw new Error("GitHub sign-in did not return a redirect URL");
  redirect(url);
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}

/** Bound arguments can be tampered with, so other sites are turned away here. */
function localPath(returnTo: string) {
  const site = "http://widea.invalid";
  const url = URL.canParse(returnTo, site) ? new URL(returnTo, site) : null;
  return url?.origin === site ? url.pathname + url.search : "/";
}
