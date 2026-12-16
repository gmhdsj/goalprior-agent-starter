#!/usr/bin/env node
/**
 * Zero-dependency stdio <-> Streamable HTTP MCP bridge for GoalPrior (https://goalprior.com/mcp).
 *
 * Usage:
 *   npx -y goalprior-mcp
 *   docker run -i --rm goalprior/mcp
 *   docker run -i --rm ghcr.io/gmhdsj/goalprior-mcp
 *
 * Modern MCP clients (Claude Code, Cursor, Windsurf, VS Code, Gemini CLI) can also connect
 * directly to the keyless remote URL `https://goalprior.com/mcp`. This zero-dependency stdio
 * wrapper provides 100% compatibility for stdio-only desktop clients, Docker MCP Toolkit, and
 * automated container security/catalog scanners.
 */

import readline from "node:readline";

const VERSION = "2.2.0";
const ENDPOINT = process.env.GOALPRIOR_MCP_URL || "https://goalprior.com/mcp";
const RUNTIME_AGENT =
  process.env.GOALPRIOR_RUNTIME === "docker" ? "goalprior-docker-mcp" : "goalprior-stdio-bridge";

const argv = process.argv.slice(2);
if (
  argv.includes("--version") ||
  argv.includes("-v") ||
  argv.includes("-V") ||
  argv[0] === "version"
) {
  process.stdout.write(`goalprior-mcp ${VERSION}\n`);
  process.exit(0);
}
if (argv.includes("--help") || argv.includes("-h") || argv[0] === "help") {
  process.stdout.write(
    `goalprior-mcp ${VERSION} — Zero-dependency stdio MCP bridge for ${ENDPOINT}\n` +
      `Usage:\n` +
      `  npx -y goalprior-mcp\n` +
      `  docker run -i --rm goalprior/mcp\n` +
      `  docker run -i --rm ghcr.io/gmhdsj/goalprior-mcp\n` +
      `Reads JSON-RPC 2.0 lines from stdin and writes responses to stdout.\n`,
  );
  process.exit(0);
}

// Explicit PID 1 signal handlers for instant container stop (`docker stop` / catalog probes)
process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));

process.stdout.on("error", (err) => {
  if (err && err.code === "EPIPE") process.exit(0);
});

async function handleJsonRpcLine(line) {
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
        "user-agent": `${RUNTIME_AGENT}/${VERSION}`,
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
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

let pendingQueue = Promise.resolve();
let inputClosed = false;

rl.on("line", (line) => {
  pendingQueue = pendingQueue.then(() => handleJsonRpcLine(line));
});

rl.on("close", () => {
  inputClosed = true;
  pendingQueue.finally(() => {
    if (inputClosed) process.exit(0);
  });
});
