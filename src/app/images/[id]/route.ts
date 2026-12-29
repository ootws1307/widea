import { canSeeImage } from "@/lib/ideas";
import { readImage } from "@/lib/images";
import { getMember } from "@/lib/session";

export async function GET(request: Request, { params }: RouteContext<"/images/[id]">) {
  const { id } = await params;
  const allowed = (await canSeeImage(id)) || (await canSeeImage(id, await getMember()));
  const size = new URL(request.url).searchParams.get("size") === "small" ? "small" : "full";
  const file = allowed && (await readImage(id, size));
  if (!file) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/webp",
      // Private keeps it out of shared caches, which would outlive a takedown.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
