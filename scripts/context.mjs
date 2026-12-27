#!/usr/bin/env node
/**
 * Rebuilds the Graphify code knowledge graph (`pnpm context:rebuild`).
 *
 * The graph is the shared context layer for all AI agents (and humans) working
 * in this repo — see AGENTS.md. Parsing is local, deterministic and code-only
 * (tree-sitter, no LLM, no API key, nothing leaves the machine).
 *
 * To include docs/media in the graph (a semantic pass through a model), ask
 * OpenCode to run the graphify skill instead, or configure Ollama locally —
 * see docs/dev-setup.md.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** uv installs graphify here; PATH may not include it in every shell. */
const localBin = path.join(os.homedir(), ".local", "bin");
const candidates =
  process.platform === "win32"
    ? ["graphify", path.join(localBin, "graphify.exe"), path.join(localBin, "graphify")]
    : ["graphify", path.join(localBin, "graphify")];

const found = candidates.find((command) => {
  if (!existsSync(command) && path.isAbsolute(command)) {
    return false;
  }
  const probe = spawnSync(command, ["--version"], { shell: true, encoding: "utf8" });
  return probe.status === 0;
});

if (!found) {
  console.error(
    [
      "[context] Graphify CLI not found on PATH or in ~/.local/bin.",
      "",
      "Install it once:",
      '  uv tool install "graphifyy[sql,mcp]"',
      "  uv tool update-shell   (puts ~/.local/bin on PATH; reopen the terminal)",
      '  (or: pip install "graphifyy[sql,mcp]")',
      "",
      "See docs/dev-setup.md for the full setup.",
    ].join("\n"),
  );
  process.exit(1);
}

const result = spawnSync(found, ["extract", ".", "--code-only"], {
  stdio: "inherit",
  shell: true,
});

process.exit(result.status ?? 1);
