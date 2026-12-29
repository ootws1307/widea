import { describe, expect, it } from "vitest";
import { GET } from "@/app/skills/[name]/SKILL.md/route";
import { SKILLS } from "@/lib/skills";

const get = (name: string) => GET(new Request("http://x"), { params: Promise.resolve({ name }) });

describe("skill downloads", () => {
  it.each(SKILLS)("serves %s with matching frontmatter", async (name) => {
    const text = await (await get(name)).text();
    expect(text).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .{50,1024}\\n---\\n`));
  });

  it("serves nothing else", async () => {
    expect((await get("../src")).status).toBe(404);
  });
});
