import Link from "next/link";
import { Suspense } from "react";
import { countReportedIdeas } from "@/lib/moderation";
import { getMember } from "@/lib/session";
import { Avatar } from "./avatar";
import { SignInButton } from "./sign-in-button";

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-4 px-5 text-sm sm:gap-6">
        <Link href="/" className="text-lg font-semibold">
          widea<span className="text-accent">.space</span>
        </Link>
        <nav className="flex flex-1 gap-4 sm:gap-6">
          <Link href="/ideas" className="hover:underline">
            Ideas
          </Link>
          <Link href="/skills" className="hover:underline">
            Skills
          </Link>
        </nav>
        <Suspense>
          <MemberMenu />
        </Suspense>
      </div>
    </header>
  );
}

async function MemberMenu() {
  const member = await getMember();
  if (!member) {
    return (
      <SignInButton>
        Sign in<span className="max-sm:sr-only">&nbsp;with GitHub</span>
      </SignInButton>
    );
  }

  const reported = member.isModerator ? await countReportedIdeas() : 0;
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <Link href="/ideas/new" className="button button-primary max-sm:px-3">
        Share<span className="max-sm:sr-only">&nbsp;an idea</span>
      </Link>
      <Link
        href={`/members/${member.username}`}
        aria-label={reported ? `Your profile, reported ideas: ${reported}` : "Your profile"}
        className="relative"
      >
        <Avatar image={member.image} size={32} />
        {reported > 0 && (
          <span className="absolute -top-1.5 -right-2 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-semibold text-paper tabular-nums">
            {reported}
          </span>
        )}
      </Link>
    </div>
  );
}
