import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SignInButton } from "@/components/sign-in-button";
import { getMember } from "@/lib/session";
import { listSkills, readManifest, siteAddress } from "@/lib/skills";
import { INSTALL_CODE_MINUTES } from "@/lib/tokens";
import { InstallCommand } from "./install-command";

export const metadata: Metadata = {
  title: "Skills",
  description: "Connect your AI agent to widea.space with one command.",
};

export default function SkillsPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight">Skills for your AI agent</h1>
      <p className="mt-3 text-lg text-pretty text-muted">
        Your agent already knows your project. These skills let it use that
        knowledge here. One command installs them and connects your account.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading the command…</p>}>
        <Install />
        <SkillList />
      </Suspense>
    </div>
  );
}

async function Install() {
  const member = await getMember();
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Install</h2>
      <InstallCommand site={siteAddress()} signedIn={Boolean(member)} />
      <p className="mt-3 text-pretty text-muted">
        Paste it in your terminal. It finds the AI tools on your computer and lets
        you choose which ones get the skills. Works on macOS and Linux, and on
        Windows in WSL or Git Bash.
      </p>
      {member ? (
        <p className="mt-3 text-pretty text-muted">
          The copied command connects your tools as {member.username}. It works once,
          within {INSTALL_CODE_MINUTES} minutes.
        </p>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
          <SignInButton returnTo="/skills" />
          <p className="min-w-0 flex-1 basis-60 text-pretty text-muted">
            Sign in before you copy, and the command connects your account too.
          </p>
        </div>
      )}
    </section>
  );
}

async function SkillList() {
  await connection();
  const [skills, { version }] = await Promise.all([listSkills(), readManifest()]);
  return (
    <>
      <section className="mt-12">
        <h2 className="text-xl font-semibold">What you get</h2>
        <dl className="mt-4 grid gap-6 sm:grid-cols-2">
          {skills.map((skill) => (
            <div key={skill.name}>
              <dt className="font-semibold">
                <a href={`/skills/${skill.name}/SKILL.md`} className="underline">
                  {skill.name}
                </a>
              </dt>
              <dd className="mt-1 text-pretty text-muted">{skill.summary}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="mt-12">
        <h2 className="text-xl font-semibold">Always up to date</h2>
        <p className="mt-3 text-pretty text-muted">
          Each time your agent uses a skill, it compares its version with this site
          and updates itself, new skills included. The current version is{" "}
          <code className="font-mono text-sm text-ink">{version}</code>.
        </p>
        <p className="mt-3 text-pretty text-muted">
          You can{" "}
          <a href="/install" className="underline hover:text-ink">
            read the install script
          </a>{" "}
          first. To uninstall, delete the{" "}
          <code className="font-mono text-sm">widea-</code> folders it listed and{" "}
          <code className="font-mono text-sm">~/.config/widea</code>.
        </p>
      </section>
    </>
  );
}
