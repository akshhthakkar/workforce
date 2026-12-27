import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";

/**
 * Starts the compiled server. Vitest's transpiler emits no decorator metadata,
 * so only the tsc build can show whether Nest resolves the dependency graph.
 */
describe("compiled API boot", () => {
  it("starts and answers the liveness probe", async () => {
    const entry = path.resolve(process.cwd(), "dist/main.js");
    expect(existsSync(entry), "build the API before running tests").toBe(true);

    const port = 4700 + Math.floor(Math.random() * 200);
    // Liveness needs no database; an unreachable URL also keeps .env unread.
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PORT: String(port),
      LOG_LEVEL: "fatal",
      DATABASE_URL: "postgresql://boot:boot@127.0.0.1:1/boot",
    };
    delete env.REDIS_URL;

    const server = spawn(process.execPath, [entry], { env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    server.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    server.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));

    try {
      let response: Response | null = null;
      const deadline = Date.now() + 30_000;
      while (response === null && Date.now() < deadline && server.exitCode === null) {
        response = await fetch(`http://127.0.0.1:${port}/api/v1/health`).catch(() => null);
        if (response === null) {
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      expect(response?.status, output).toBe(200);
      expect(response?.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response?.headers.get("x-powered-by")).toBeNull();

      // "mine" must reach the signed-in route, not be parsed as a job id (400).
      const mine = await fetch(`http://127.0.0.1:${port}/api/v1/jobs/mine`);
      expect([401, 503]).toContain(mine.status);
    } finally {
      server.kill();
    }
  });
});
