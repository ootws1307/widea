import { existsSync } from "node:fs";

if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");

/** Same server as DATABASE_URL, but always a separate `widea_test` database. */
export function testDatabaseUrl() {
  const url = new URL(process.env.DATABASE_URL!);
  url.pathname = "/widea_test";
  return url.href;
}
