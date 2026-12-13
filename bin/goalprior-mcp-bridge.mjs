#!/usr/bin/env node
/**
 * Zero-dependency stdio <-> Streamable HTTP MCP bridge for GoalPrior (https://goalprior.com/mcp).
 *
 * Modern MCP clients (Claude Code, Cursor, Windsurf, VS Code, Smithery) can connect directly
 * to the keyless remote URL `https://goalprior.com/mcp` without running any local process.
 * This lightweight bridge provides 100% stdio compatibility for older local MCP hosts and
 * container-based MCP inspectors (such as Glama MCP Inspector) with zero npm dependencies.
 */

import readline from "node:readline";

const ENDPOINT = process.env.GOALPRIOR_MCP_URL || "https://goalprior.com/mcp";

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
        "user-agent": "goalprior-stdio-bridge/2.0.0",
      },
      body: JSON.stringify(parsed),
    });

    if (res.status === 202 || res.status === 204) {
      return;
    }

    const text = await res.text();
    if (text && text.trim().length > 0) {
      // Ensure single-line JSON-RPC output over stdout per MCP stdio transport spec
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
