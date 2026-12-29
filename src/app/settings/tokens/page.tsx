import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { SignInButton } from "@/components/sign-in-button";
import { auth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getMember } from "@/lib/session";
import { revokeToken } from "./actions";
import { CreateTokenForm } from "./create-token-form";

export const metadata: Metadata = { title: "Tokens" };

export default function TokensPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Tokens</h1>
      <p className="mt-2 max-w-xl text-pretty text-muted">
        A token lets the widea skills act as you from your own machine. Treat it
        like a password: keep it out of your repositories and chats.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading your tokens…</p>}>
        <Tokens />
      </Suspense>
    </div>
  );
}

async function Tokens() {
  const member = await getMember();
  if (!member) {
    return (
      <div className="mt-8">
        <p className="mb-4">Sign in to create and manage your tokens.</p>
        <SignInButton returnTo="/settings/tokens" />
      </div>
    );
  }

  const { apiKeys } = await auth.api.listApiKeys({
    query: { sortBy: "createdAt", sortDirection: "desc" },
    headers: await headers(),
  });

  return (
    <>
      <CreateTokenForm activeIds={apiKeys.map((key) => key.id)} />
      <h2 className="mt-12 text-lg font-semibold">Your tokens</h2>
      {apiKeys.length === 0 ? (
        <p className="mt-2 text-muted">You have no tokens yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {apiKeys.map((key) => (
            <li
              key={key.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"
            >
              <div className="min-w-0">
                <p className="font-medium break-words">{key.name}</p>
                <p className="mt-1 text-sm text-muted">
                  <code className="font-mono">{key.start}…</code>
                  {" · "}
                  {key.lastRequest
                    ? `last used ${formatDate(key.lastRequest)}`
                    : "never used"}
                  {key.expiresAt && ` · expires ${formatDate(key.expiresAt)}`}
                </p>
              </div>
              <ConfirmButton
                action={revokeToken.bind(null, key.id)}
                label="Revoke"
                accessibleLabel={`Revoke ${key.name}`}
                confirmLabel="Revoke for good"
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
