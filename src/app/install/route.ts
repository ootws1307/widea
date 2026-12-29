import { connection } from "next/server";
import { readInstaller } from "@/lib/skills";

export async function GET() {
  await connection(); // the address is known only where the site runs
  return new Response(await readInstaller(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
