import { DEMO_HEADERS, demoDocument } from "@/lib/demo";
import { getIdea } from "@/lib/ideas";
import { getMember } from "@/lib/session";

export async function GET(request: Request, { params }: RouteContext<"/demos/[slug]">) {
  const { slug } = await params;
  const idea = (await getIdea(slug)) ?? (await getIdea(slug, await getMember()));
  if (!idea?.demoHtml) return new Response("Not found", { status: 404 });

  // On its own in a tab, a demo could pass for a page of this site and then
  // lead visitors elsewhere. Inside our frame it can do neither.
  if (request.headers.get("sec-fetch-dest") === "document") {
    return new Response(null, { status: 307, headers: { Location: `/ideas/${slug}/demo` } });
  }
  return new Response(demoDocument(idea.demoHtml), { headers: DEMO_HEADERS });
}
