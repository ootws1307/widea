import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as connect } from "@/app/api/v1/connect/route";
import { GET as getMe } from "@/app/api/v1/me/route";
import { GET as getFile } from "@/app/skills/[...path]/route";
import { db } from "@/db";
import { apikey, memberBlock, user, verification } from "@/db/schema";
import { createInstallCode } from "@/lib/connect";
import { listSkills, readInstaller, readManifest } from "@/lib/skills";
import { newMember } from "./members";

const file = (name: string) =>
  getFile(new Request("http://x"), { params: Promise.resolve({ path: name.split("/") }) });

const redeem = (code: string) =>
  connect(new Request("http://x", { method: "POST", body: JSON.stringify({ code }) }));

describe("published skills", () => {
  it("have the frontmatter that agents and the Skills page need", async () => {
    const skills = await listSkills();
    expect(skills.map(({ name }) => name)).toEqual(["widea-find", "widea-share"]);
    for (const { name, summary } of skills) {
      const text = await (await file(`${name}/SKILL.md`)).text();
      expect(text).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .{50,1024}\\n`));
      expect(summary.length).toBeGreaterThan(20);
      expect(text).toContain("bash ~/.config/widea/install.sh --update");
    }
  });

  it.each(["../package.json", "widea-find/../install.sh", "install.sh", "widea-find"])(
    "do not include %s",
    async (name) => expect((await file(name)).status).toBe(404),
  );
});

describe("install codes", () => {
  it("become a working token once", async () => {
    const member = await newMember("installer");
    const code = await createInstallCode(member.id);
    const stored = await db.select().from(verification).where(eq(verification.value, member.id));
    expect(JSON.stringify(stored)).not.toContain(code);

    const { token } = await (await redeem(code)).json();
    const me = await getMe(
      new Request("http://x", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect((await me.json()).username).toBe("installer");
    expect((await redeem(code)).status).toBe(400);
  });

  it("are refused when unknown, expired, or their member is blocked or gone", async () => {
    const expired = await newMember("too-late");
    const late = await createInstallCode(expired.id);
    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(verification.value, expired.id));

    const blocked = await newMember("shut-out");
    const barred = await createInstallCode(blocked.id);
    await db.insert(memberBlock).values({ memberId: blocked.id, reason: "Spam" });

    const gone = await newMember("moved-on");
    const orphan = await createInstallCode(gone.id);
    await db.delete(user).where(eq(user.id, gone.id));

    for (const code of ["", "f".repeat(32), late, barred, orphan]) {
      expect((await redeem(code)).status).toBe(400);
    }
    const tokens = await db.select().from(apikey).where(eq(apikey.referenceId, blocked.id));
    expect(tokens).toHaveLength(1); // only the one newMember() made
  });
});

/** Runs the real script against a site whose skills the test can change. */
describe("install script", () => {
  let server: Server;
  let site: string;
  let home: string;
  let published: { version: string; files: Map<string, string> };
  let offline = false;

  beforeAll(async () => {
    server = createServer(async (request, response) => {
      if (offline) return void response.destroy();
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const answer = await respond(
        new Request(`${site}${request.url}`, {
          method: request.method,
          headers: { authorization: request.headers.authorization ?? "" },
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
      );
      response.writeHead(answer.status).end(Buffer.from(await answer.arrayBuffer()));
    });
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    vi.stubEnv("BETTER_AUTH_URL", site);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    server.close();
  });

  async function respond(request: Request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/install") return new Response(await readInstaller());
    if (pathname === "/api/v1/connect") return connect(request);
    if (pathname === "/api/v1/me") return getMe(request);
    if (pathname === "/skills/manifest") {
      return new Response(`version ${published.version}\n${[...published.files.keys()].join("\n")}\n`);
    }
    const content = published.files.get(pathname.slice("/skills/".length));
    return new Response(content ?? "Not found", { status: content ? 200 : 404 });
  }

  beforeEach(async () => {
    offline = false;
    home = mkdtempSync(path.join(tmpdir(), "widea-home-"));
    const { version, files } = await readManifest();
    published = { version, files: new Map() };
    for (const name of files) published.files.set(name, await (await file(name)).text());
    return () => rmSync(home, { recursive: true });
  });

  /** The output is not a terminal, so the script asks nothing. */
  const run = (script: string, ...args: string[]) =>
    new Promise<{ code: number; output: string }>((resolve) => {
      execFile(
        "bash",
        [script, ...args],
        { env: { NODE_ENV: "test", PATH: process.env.PATH, HOME: home } },
        (error, stdout, stderr) =>
          resolve({ code: error ? Number(error.code) : 0, output: stdout + stderr }),
      );
    });

  const install = async (...args: string[]) => {
    const script = path.join(home, "downloaded.sh");
    writeFileSync(script, await readInstaller());
    return run(script, ...args);
  };
  const update = () => run(path.join(home, ".config/widea/install.sh"), "--update");
  const inHome = (name: string) => path.join(home, name);
  const read = (name: string) => readFileSync(inHome(name), "utf8");

  it("installs for the tools it finds and connects the account", async () => {
    mkdirSync(inHome(".claude"));
    mkdirSync(inHome(".codex"));
    mkdirSync(inHome(".claude-work/projects"), { recursive: true });
    const member = await newMember("fresh-start");
    const { code, output } = await install(await createInstallCode(member.id));

    expect(output).toContain("Connected as fresh-start.");
    expect(code).toBe(0);
    for (const folder of [".claude/skills", ".claude-work/skills", ".agents/skills"]) {
      for (const [name, content] of published.files) {
        expect(read(`${folder}/${name}`)).toBe(content);
      }
    }
    expect(read(".config/widea/env")).toMatch(
      new RegExp(`^WIDEA_URL=${site}\\nWIDEA_TOKEN=widea_[A-Za-z]{64}\\n$`),
    );
    expect(statSync(inHome(".config/widea/env")).mode & 0o777).toBe(0o600);
    expect(output).not.toContain("widea_");
    expect((await update()).output).toBe("The widea skills are up to date.\n");
  });

  it("uses the shared folder when it finds no tool, and keeps an earlier connection", async () => {
    const member = await newMember("comes-back");
    await install(await createInstallCode(member.id));
    expect(existsSync(inHome(".agents/skills/widea-find/SKILL.md"))).toBe(true);
    expect(existsSync(inHome(".claude"))).toBe(false);

    const env = read(".config/widea/env");
    expect((await install()).output).toContain("Connected as comes-back.");
    expect((await install("0".repeat(32))).output).toContain("Connected as comes-back.");
    expect(read(".config/widea/env")).toBe(env);
  });

  it("installs without an account and says how to connect", async () => {
    const { output } = await install();
    expect(output).toContain(`${site}/skills to connect`);
    expect(existsSync(inHome(".config/widea/env"))).toBe(false);
    expect(existsSync(inHome(".agents/skills/widea-find/SKILL.md"))).toBe(true);
  });

  it("updates changed, new and retired skills, and leaves deleted ones deleted", async () => {
    mkdirSync(inHome(".claude"));
    mkdirSync(inHome(".codex"));
    mkdirSync(inHome(".kiro"));
    await install();
    writeFileSync(inHome(".claude/skills/mine.md"), "Not ours");
    rmSync(inHome(".agents/skills/widea-share"), { recursive: true });
    rmSync(inHome(".kiro/skills/widea-find"), { recursive: true });
    rmSync(inHome(".kiro/skills/widea-share"), { recursive: true });

    published.version = "aaaaaaaaaaaa";
    published.files.set("widea-find/SKILL.md", "better");
    published.files.set("widea-remix/SKILL.md", "brand new");
    published.files.set("widea-remix/references/more.md", "details");
    const { output } = await update();

    expect(output).toContain("updated to version aaaaaaaaaaaa");
    expect(output).toContain(`- changed: ${inHome(".claude/skills/widea-find/SKILL.md")}`);
    expect(output).toContain(`- new: ${inHome(".claude/skills/widea-remix/SKILL.md")}`);
    expect(output).not.toContain("widea-share");
    for (const folder of [".claude/skills", ".agents/skills"]) {
      expect(read(`${folder}/widea-find/SKILL.md`)).toBe("better");
      expect(read(`${folder}/widea-remix/references/more.md`)).toBe("details");
    }
    expect(read(".claude/skills/mine.md")).toBe("Not ours");
    expect(existsSync(inHome(".agents/skills/widea-share"))).toBe(false);
    expect(existsSync(inHome(".kiro/skills/widea-remix"))).toBe(false);
    expect((await update()).output).toBe("The widea skills are up to date.\n");

    published.version = "bbbbbbbbbbbb";
    published.files.delete("widea-share/SKILL.md");
    expect((await update()).output).toContain("- removed, no longer offered: widea-share");
    expect(existsSync(inHome(".claude/skills/widea-share"))).toBe(false);
  });

  it("keeps the installed skills when the site is down or answers nonsense", async () => {
    await install();
    const before = read(".agents/skills/widea-find/SKILL.md");

    offline = true;
    const down = await update();
    expect(down).toMatchObject({ code: 0 });
    expect(down.output).toContain("Continue with the installed skills.");

    offline = false;
    published.version = "<html>";
    expect((await update()).output).toContain("Continue with the installed skills.");

    published.version = "cccccccccccc";
    published.files.set("widea-find/SKILL.md", ""); // listed, but the download fails
    expect((await update()).output).toContain("Continue with the installed skills.");
    expect(read(".agents/skills/widea-find/SKILL.md")).toBe(before);
  });

  it("never writes outside its own folders", async () => {
    await install();
    published.version = "dddddddddddd";
    published.files.set("widea-x/../../../escaped.md", "bad");
    published.files.set("other/SKILL.md", "bad");
    await update();
    expect(existsSync(inHome("escaped.md"))).toBe(false);
    expect(existsSync(inHome(".agents/escaped.md"))).toBe(false);
    expect(existsSync(inHome(".agents/skills/other"))).toBe(false);
  });

  it("refuses a cut-off command", async () => {
    const { code, output } = await install("abc123");
    expect(code).toBe(1);
    expect(output).toContain("Copy it again");
    expect(existsSync(inHome(".agents"))).toBe(false);
  });
});
