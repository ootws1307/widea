import { readFile } from "node:fs/promises";
import path from "node:path";

export const SKILLS = ["widea-find", "widea-share"];

/** The skills live in the repository's `skills` folder, next to the server. */
export async function readSkill(name: string) {
  if (!SKILLS.includes(name)) return null;
  return readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "skills", name, "SKILL.md"), "utf8");
}
