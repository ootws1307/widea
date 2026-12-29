import { connection } from "next/server";
import { readManifest } from "@/lib/skills";

/** Plain text, because the install script reads it without a JSON parser. */
export async function GET() {
  await connection();
  const { version, files } = await readManifest();
  return new Response(`version ${version}\n${files.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
