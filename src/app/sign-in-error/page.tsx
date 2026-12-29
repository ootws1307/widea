import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactLink } from "@/components/contact-link";
import { SignInButton } from "@/components/sign-in-button";

export const metadata: Metadata = { title: "Sign-in failed", robots: { index: false } };

export default function SignInErrorPage({ searchParams }: PageProps<"/sign-in-error">) {
  return (
    <Suspense>
      <Explanation error={searchParams.then(({ error }) => error)} />
    </Suspense>
  );
}

async function Explanation(props: { error: Promise<string | string[] | undefined> }) {
  if ((await props.error) === "account_blocked") {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">This account is blocked</h1>
        <div className="mt-3 grid gap-3 text-muted">
          <p>A moderator blocked it for breaking the rules. You can still read everything here.</p>
          <ContactLink before="If you think this is a mistake, write to" />
        </div>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">You are not signed in</h1>
      <p className="mt-3 mb-5 text-muted">
        GitHub sent you back without completing the sign-in. Nothing was changed.
      </p>
      <SignInButton>Try again</SignInButton>
    </>
  );
}
