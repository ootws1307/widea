import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { topMembers } from "@/lib/members";

export const metadata: Metadata = { title: "Top members" };

export default function MembersPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Top members</h1>
      <p className="mt-3 text-pretty text-muted">
        Ranked by the members who tried their ideas. Everyone starts at 3 and moves
        as ratings come in, so it takes more than one perfect score to lead.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading members…</p>}>
        <Members />
      </Suspense>
    </div>
  );
}

async function Members() {
  await connection();
  const members = await topMembers(50);
  if (!members.length) return <p className="mt-8 text-muted">No idea has been rated yet.</p>;

  return (
    <ol className="mt-6 divide-y divide-line">
      {members.map((member, index) => (
        <li key={member.username} className="relative flex items-center gap-4 py-3.5">
          <span className="w-6 shrink-0 text-right text-muted tabular-nums">{index + 1}</span>
          <Avatar image={member.image} size={32} />
          <div className="min-w-0 flex-1">
            <Link
              href={`/members/${member.username}`}
              className="block truncate font-medium after:absolute after:inset-0 hover:underline"
            >
              {member.name}
            </Link>
            <span className="text-sm text-muted">
              {member.ideas} rated {member.ideas === 1 ? "idea" : "ideas"}
            </span>
          </div>
          <span className="text-right text-sm">
            <span className="block text-base font-semibold tabular-nums">
              {member.overall.toFixed(1)}
            </span>
            <span className="text-muted">
              {member.ratings} {member.ratings === 1 ? "rating" : "ratings"}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
