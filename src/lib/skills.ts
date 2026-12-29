import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Every folder in the repository's `skills` folder is a skill, and all of its
 * files are published. A new folder there reaches the members by itself: the
 * version changes, and their installed skills update from it.
 */
const ROOT = path.join(/*turbopackIgnore: true*/ process.cwd(), "skills");
const PUBLISHED = /^widea-[a-z0-9-]+(\/[A-Za-z0-9_][A-Za-z0-9._-]*)+$/;

async function listFiles() {
  const entries = await readdir(ROOT, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(ROOT, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, "/"),
    )
    .filter((file) => PUBLISHED.test(file))
    .sort();
}

/** Returns null for anything that is not a published file. */
export async function readSkillFile(file: string) {
  if (!(await listFiles()).includes(file)) return null;
  return readFile(path.join(/*turbopackIgnore: true*/ ROOT, file));
}

/** The install script, which also updates the skills, for the site at this address. */
export async function readInstaller() {
  const script = await readFile(path.join(/*turbopackIgnore: true*/ ROOT, "install.sh"), "utf8");
  return script.replaceAll("__WIDEA_SITE__", siteAddress());
}

export function siteAddress() {
  return new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
}

/** The version follows from the content, so nobody has to remember to raise it. */
export async function readManifest() {
  const files = await listFiles();
  const hash = createHash("sha256").update(await readInstaller());
  for (const file of files) hash.update(`\0${file}\0`).update((await readSkillFile(file))!);
  return { version: hash.digest("hex").slice(0, 12), files };
}

/** Names with the summary that people read on the Skills page. */
export async function listSkills() {
  const files = (await listFiles()).filter((file) => /^[^/]+\/SKILL\.md$/.test(file));
  return Promise.all(
    files.map(async (file) => {
      const text = (await readSkillFile(file))!.toString("utf8");
      return {
        name: file.split("/")[0],
        summary: text.match(/^ {2}summary: "(.+)"$/m)?.[1] ?? "",
      };
    }),
  );
}
