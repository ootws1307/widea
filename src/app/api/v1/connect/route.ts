import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { redeemInstallCode } from "@/lib/connect";

const input = z.object({ code: z.string().max(100) });

/** Used by the install script. The code itself is the credential. */
export async function POST(request: Request) {
  const parsed = input.safeParse(await readJson(request));
  const token = parsed.success && (await redeemInstallCode(parsed.data.code));
  if (!token) {
    return apiError(400, "invalid_code", "This code is unknown, expired or already used.");
  }
  return Response.json({ token }, { headers: { "Cache-Control": "no-store" } });
}
