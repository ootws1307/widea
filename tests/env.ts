import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testDatabaseUrl } from "./test-database";

Object.assign(process.env, {
  DATABASE_URL: testDatabaseUrl(),
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "test-only-secret-7f3a9c1e5b8d2046",
  GITHUB_CLIENT_ID: "test-client",
  GITHUB_CLIENT_SECRET: "test-secret",
  UPLOAD_DIR: mkdtempSync(join(tmpdir(), "widea-test-")),
});
