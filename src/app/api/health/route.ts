import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";

/** Tells Docker, and any uptime monitor, whether the site can do its work. */
export async function GET() {
  await connection();
  try {
    await db.execute(sql`select 1 from idea limit 1`);
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error("Health check failed:", error);
    return Response.json({ status: "database unavailable" }, { status: 503 });
  }
}
