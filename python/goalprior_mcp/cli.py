"""Zero-dependency Python stdio <-> Streamable HTTP MCP bridge for GoalPrior."""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

from . import __version__


def main() -> None:
    endpoint = os.environ.get("GOALPRIOR_MCP_URL", "https://goalprior.com/mcp")
    args = sys.argv[1:]
    if "--version" in args or "-v" in args:
        print(f"goalprior-mcp {__version__}")
        return
    if "--help" in args or "-h" in args:
        print(
            f"goalprior-mcp {__version__} — Zero-dependency stdio bridge to {endpoint}\n"
            "Usage: goalprior-mcp (reads JSON-RPC 2.0 lines on stdin, writes responses to stdout)"
        )
        return

    for raw_line in sys.stdin:
        trimmed = raw_line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError:
            sys.stdout.write(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": None,
                        "error": {"code": -32700, "message": "Parse error: invalid JSON on stdin"},
                    }
                )
                + "\n"
            )
            sys.stdout.flush()
            continue

        has_id = isinstance(parsed, dict) and "id" in parsed and parsed["id"] is not None
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(parsed).encode("utf-8"),
            method="POST",
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": f"goalprior-py-stdio/{__version__}",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=20.0) as resp:
                if resp.status in (202, 204):
                    continue
                body = resp.read().decode("utf-8").strip()
                if body:
                    compact = json.dumps(json.loads(body), separators=(",", ":"))
                    sys.stdout.write(compact + "\n")
                    sys.stdout.flush()
        except Exception as exc:
            if has_id:
                sys.stdout.write(
                    json.dumps(
                        {
                            "jsonrpc": "2.0",
                            "id": parsed.get("id"),
                            "error": {
                                "code": -32603,
                                "message": f"Failed to reach GoalPrior MCP gateway ({endpoint}): {exc}",
                            },
                        }
                    )
                    + "\n"
                )
                sys.stdout.flush()


if __name__ == "__main__":
    main()
