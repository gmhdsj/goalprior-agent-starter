#!/usr/bin/env node
/**
 * Zero-dependency stdio <-> Streamable HTTP MCP bridge for GoalPrior (https://goalprior.com/mcp).
 *
 * Usage:
 *   npx -y goalprior-mcp
 *
 * Modern MCP clients (Claude Code, Cursor, Windsurf, VS Code, Gemini CLI) can also connect
 * directly to the keyless remote URL `https://goalprior.com/mcp`. This zero-dependency stdio
 * wrapper provides 100% compatibility for stdio-only desktop clients and container scanners.
 */

import readline from "node:readline";

const VERSION = "2.1.0";
const ENDPOINT = process.env.GOALPRIOR_MCP_URL || "https://goalprior.com/mcp";

const argv = process.argv.slice(2);
if (argv.includes("--version") || argv.includes("-v")) {
  process.stdout.write(`goalprior-mcp ${VERSION}\n`);
  process.exit(0);
}
if (argv.includes("--help") || argv.includes("-h")) {
  process.stdout.write(
    `goalprior-mcp ${VERSION} — Zero-dependency stdio MCP bridge for ${ENDPOINT}\n` +
      `Usage: npx -y goalprior-mcp (reads JSON-RPC 2.0 lines from stdin, writes to stdout)\n`,
  );
  process.exit(0);
}

process.stdout.on("error", (err) => {
  if (err && err.code === "EPIPE") process.exit(0);
});

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON on stdin" },
      }) + "\n",
    );
    return;
  }

  const hasId =
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    Object.prototype.hasOwnProperty.call(parsed, "id") &&
    parsed.id !== undefined;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": `goalprior-stdio-bridge/${VERSION}`,
      },
      body: JSON.stringify(parsed),
    });

    if (res.status === 202 || res.status === 204) {
      return;
    }

    const text = await res.text();
    if (text && text.trim().length > 0) {
      const compact = JSON.stringify(JSON.parse(text));
      process.stdout.write(compact + "\n");
    }
  } catch (err) {
    if (hasId) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: parsed.id ?? null,
          error: {
            code: -32603,
            message: `Failed to reach GoalPrior MCP gateway (${ENDPOINT}): ${err instanceof Error ? err.message : String(err)}`,
          },
        }) + "\n",
      );
    }
  }
});
