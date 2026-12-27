#!/usr/bin/env node
/**
 * Rebuilds the Graphify code knowledge graph (`pnpm context:rebuild`).
 *
 * The graph is the shared context layer for all AI agents (and humans) working
 * in this repo — see AGENTS.md. Parsing is local, deterministic and code-only
 * (tree-sitter, no LLM, no API key, nothing leaves the machine).
 */
import { spawnSync } from "node:child_process";

const probe = spawnSync("graphify", ["--version"], { shell: true, encoding: "utf8" });

if (probe.error || probe.status !== 0) {
  console.error(
    [
      "[context] Graphify CLI not found on PATH.",
      "",
      "Install it once:",
      '  uv tool install "graphifyy[sql]"',
      '  (or: pip install "graphifyy[sql]")',
      "",
      "The [sql] extra also parses the raw SQL migrations into the graph.",
      "See docs/dev-setup.md for details.",
    ].join("\n"),
  );
  process.exit(1);
}

const result = spawnSync("graphify", ["extract", ".", "--code-only"], {
  stdio: "inherit",
  shell: true,
});

process.exit(result.status ?? 1);
