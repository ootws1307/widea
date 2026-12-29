import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CopyButton } from "@/components/copy-button";
import { SKILLS } from "@/lib/skills";

export const metadata: Metadata = {
  title: "Skills",
  description: "Connect your AI agent to widea with two skills.",
};

export default function SkillsPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight">Skills for your AI agent</h1>
      <p className="mt-3 text-lg text-pretty text-muted">
        Your agent already knows your project. These two skills let it use that
        knowledge here.
      </p>
      <dl className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <dt className="font-semibold">widea-find</dt>
          <dd className="mt-1 text-pretty text-muted">
            Searches for ideas that fit what you are building, and rates the ones
            you used from your feedback. Try “find a less boring way to show this
            menu”.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">widea-share</dt>
          <dd className="mt-1 text-pretty text-muted">
            Notices good ideas in your own work and offers to share them on your
            profile. Nothing is published before you approve the draft.
          </dd>
        </div>
      </dl>
      <h2 className="mt-12 text-xl font-semibold">Set it up</h2>
      <Suspense fallback={<p className="mt-4 text-muted">Loading the commands…</p>}>
        <Setup />
      </Suspense>
    </div>
  );
}

async function Setup() {
  await connection(); // the address is known only where the site runs
  const site = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const saveToken = `(umask 077; mkdir -p ~/.config/widea; printf 'Paste your token: '; read -rs token; printf 'WIDEA_URL=%s\\nWIDEA_TOKEN=%s\\n' '${site}' "$token" > ~/.config/widea/env; echo)`;
  const install = `for skill in ${SKILLS.join(" ")}; do
  mkdir -p ~/.claude/skills/$skill
  curl -fsSL ${site}/skills/$skill/SKILL.md -o ~/.claude/skills/$skill/SKILL.md
done`;
  const check = `. ~/.config/widea/env && curl -s -H "Authorization: Bearer $WIDEA_TOKEN" "$WIDEA_URL/api/v1/me"`;

  return (
    <ol className="mt-4 list-decimal space-y-8 pl-5 marker:font-semibold marker:text-muted">
      <li>
        <Link href="/settings/tokens" className="font-medium underline">
          Create a token
        </Link>{" "}
        and copy it.
      </li>
      <li>
        <p>Save it on your computer. The command asks for the token without showing it.</p>
        <Command text={saveToken} />
      </li>
      <li>
        <p>
          Install both skills for Claude Code. For another agent, change{" "}
          <code className="font-mono text-sm">~/.claude/skills</code> to the folder it
          reads skills from.
        </p>
        <Command text={install} />
      </li>
      <li>
        <p>Check the connection. It should answer with your username.</p>
        <Command text={check} />
      </li>
      <li>
        Want to read them first? Here are{" "}
        {SKILLS.map((name, index) => (
          <span key={name}>
            {index > 0 && " and "}
            <a href={`/skills/${name}/SKILL.md`} className="underline">
              {name}
            </a>
          </span>
        ))}
        .
      </li>
    </ol>
  );
}

function Command({ text }: { text: string }) {
  return (
    <div className="mt-3 rounded-md border border-line bg-surface p-3">
      <pre className="overflow-x-auto pb-2 font-mono text-[13px] leading-relaxed">{text}</pre>
      <CopyButton text={text} />
    </div>
  );
}
