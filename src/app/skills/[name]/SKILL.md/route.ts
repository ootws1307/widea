import { readSkill } from "@/lib/skills";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/skills/[name]/SKILL.md">,
) {
  const skill = await readSkill((await params).name);
  if (skill === null) return new Response("Not found", { status: 404 });
  return new Response(skill, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
