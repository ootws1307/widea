import { readSkillFile } from "@/lib/skills";

export async function GET(_request: Request, { params }: RouteContext<"/skills/[...path]">) {
  const file = (await params).path.join("/");
  const content = await readSkillFile(file);
  if (!content) return new Response("Not found", { status: 404 });
  const type = file.endsWith(".md") ? "text/markdown" : "text/plain";
  return new Response(new Uint8Array(content), {
    headers: { "Content-Type": `${type}; charset=utf-8` },
  });
}
