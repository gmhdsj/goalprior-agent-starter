"""Zero-dependency Python stdio <-> Streamable HTTP MCP bridge & quick CLI for GoalPrior."""

from __future__ import annotations

import json
import os
import sys
import urllib.request
from typing import List

from .client import DEFAULT_ORIGIN, PACKAGE_VERSION, GoalPriorClient
from .math import dixon_coles_summary, shin_devig


def _run_stdio_bridge(endpoint: str) -> None:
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
                "User-Agent": f"goalprior-py-stdio/{PACKAGE_VERSION}",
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


def main(argv: List[str] | None = None) -> None:
    endpoint = os.environ.get("GOALPRIOR_MCP_URL", f"{DEFAULT_ORIGIN}/mcp")
    args = list(sys.argv[1:] if argv is None else argv)

    if "--version" in args or "-v" in args:
        print(f"goalprior {PACKAGE_VERSION}")
        return

    if "--help" in args or "-h" in args:
        print(
            f"goalprior {PACKAGE_VERSION} — Zero-dependency MCP stdio bridge & football quant toolkit\n"
            f"MCP Gateway: {endpoint}\n\n"
            "Usage:\n"
            "  goalprior-mcp                   Run JSON-RPC 2.0 MCP stdio bridge (default)\n"
            "  goalprior                       Run JSON-RPC 2.0 MCP stdio bridge (default)\n"
            "  goalprior shin <p1> <p2> [...]  5-method Shin (1993) normalization (decimal >1 or YES prices 0..1)\n"
            "  goalprior matrix <lh> <la>      16x16 Dixon-Coles summary, Clean Sheet % & balanced lines\n"
            "  goalprior prior <home> <away>   Fetch live scheduled prior or What-If Sandbox link\n"
        )
        return

    if args and args[0] == "shin":
        if len(args) < 3:
            raise SystemExit("Usage: goalprior shin <v1> <v2> [v3 ...]")
        vals = [float(x) for x in args[1:]]
        print(json.dumps(shin_devig(vals), indent=2))
        return

    if args and args[0] == "matrix":
        if len(args) < 3:
            raise SystemExit("Usage: goalprior matrix <lambda_home> <lambda_away> [rho]")
        lh = float(args[1])
        la = float(args[2])
        rho = float(args[3]) if len(args) >= 4 else -0.11
        print(json.dumps(dixon_coles_summary(lh, la, rho=rho), indent=2))
        return

    if args and args[0] == "prior":
        if len(args) < 3:
            raise SystemExit("Usage: goalprior prior <home_team> <away_team>")
        client = GoalPriorClient()
        print(json.dumps(client.get_match_prior(args[1], args[2]), indent=2, ensure_ascii=False))
        return

    _run_stdio_bridge(endpoint)


if __name__ == "__main__":
    main()
