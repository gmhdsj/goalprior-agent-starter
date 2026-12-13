#!/usr/bin/env python3
"""
GoalPrior Independent Bayesian Prior Starter for Prediction Market Agents (Polymarket / Kalshi).

Zero API keys, zero external dependencies (Python 3.9+ stdlib only).

What this script demonstrates:
1. Calls the keyless Streamable HTTP MCP endpoint (`https://goalprior.com/mcp`) to fetch upcoming
   Tier-1 scheduled football fixtures and pure 31-year historical score priors (IPF attack/defense
   ratings, expected goals lambda, 1X2 probabilities, FPL Clean Sheet %, and pre-match SHA-256 seal).
2. Normalizes a sample 3-outcome prediction market YES price vector (e.g. Polymarket / Kalshi
   Home YES / Draw YES / Away YES orderbook mid-prices with spread overround > 1.00) using
   Hyun Song Shin's (1993, Economic Journal) asymmetric-information normalization solver.
3. Computes the Independent Prior Divergence (p_prior - p_market) and KL-Divergence without any
   circular dependency on market prices, plus demonstrates the What-If Browser Sandbox fallback
   for unscheduled cross-league matchups.
"""

from __future__ import annotations

import json
import math
import urllib.request
from typing import Any, Dict, List, Tuple

MCP_ENDPOINT = "https://goalprior.com/mcp"


def mcp_call(tool_name: str, arguments: Dict[str, Any], req_id: int = 1) -> Dict[str, Any]:
    """Invoke a read-only tool on GoalPrior's keyless Streamable HTTP MCP gateway."""
    payload = {
        "jsonrpc": "2.0",
        "id": req_id,
        "method": "tools/call",
        "params": {
            "name": tool_name,
            "arguments": arguments,
        },
    }
    req = urllib.request.Request(
        MCP_ENDPOINT,
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "goalprior-agent-starter-py/2.0.0",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        rpc = json.loads(resp.read().decode("utf-8"))
    if "error" in rpc:
        raise RuntimeError(f"MCP error: {rpc['error']}")
    result = rpc["result"]
    if "structuredContent" in result:
        return result["structuredContent"]
    return json.loads(result["content"][0]["text"])


def shin_normalize_yes_prices(raw_yes_prices: List[float]) -> Tuple[List[float], float]:
    """
    Normalize prediction market 3-way YES contract prices q = [q_home, q_draw, q_away]
    (where sum(q) >= 1.0 due to bid-ask spread / orderbook vig) via Shin (1993) bisection.
    """
    s = sum(raw_yes_prices)
    if s <= 0:
        raise ValueError("Prices must be positive")
    if abs(s - 1.0) < 1e-6:
        return [q / s for q in raw_yes_prices], 0.0
    if s < 1.0:
        # Sub-100% sum: simple proportional scaling
        return [q / s for q in raw_yes_prices], 0.0

    def probs_at(z: float) -> List[float]:
        denom = 2.0 * (1.0 - z)
        out: List[float] = []
        for q in raw_yes_prices:
            disc = z * z + 4.0 * (1.0 - z) * (q * q) / s
            out.append((math.sqrt(max(0.0, disc)) - z) / denom)
        return out

    lo, hi = 0.0, 0.99
    for _ in range(64):
        mid = 0.5 * (lo + hi)
        if sum(probs_at(mid)) > 1.0:
            lo = mid
        else:
            hi = mid
    z_star = 0.5 * (lo + hi)
    p = probs_at(z_star)
    tot = sum(p)
    return [x / tot for x in p], z_star


def kl_divergence(p_prior: List[float], p_mkt: List[float]) -> float:
    """Kullback-Leibler divergence D_KL(P_prior || P_market) in nats."""
    return sum(p * math.log(max(p, 1e-12) / max(q, 1e-12)) for p, q in zip(p_prior, p_mkt))


def main() -> None:
    print("=== 1. Fetching Active Scheduled Fixtures from https://goalprior.com/mcp ===")
    sched = mcp_call(
        "list_recent_schedule",
        {"status": "scheduled", "lang": "en", "limit": 15},
        req_id=1,
    )
    matches = sched.get("matches", [])
    if not matches:
        sched = mcp_call("list_recent_schedule", {"status": "all", "lang": "en", "limit": 5}, req_id=2)
        matches = sched.get("matches", [])

    if not matches:
        print("No fixtures returned in window.")
        return

    # Pick the highest combined power-index fixture in the sample
    featured = max(
        matches,
        key=lambda m: (m["home_team"]["power_index"] + m["away_team"]["power_index"]),
    )
    pid = featured["pid"]
    home_name = featured["home_team"]["name"]
    away_name = featured["away_team"]["name"]
    comp_name = featured["competition"]["name"]

    print(f"Anchor Date : {sched['anchor_date']} (Window: {sched['active_window']['start']} -> {sched['active_window']['end']})")
    print(f"Featured    : [{comp_name}] {home_name} vs {away_name} (PID={pid}, UTC={featured['kickoff_utc']})")
    print(f"SHA-256 Seal: {featured['pre_match_seal_sha256']}")

    p_prior = [
        featured["probabilities_1x2_pct"]["home"] / 100.0,
        featured["probabilities_1x2_pct"]["draw"] / 100.0,
        featured["probabilities_1x2_pct"]["away"] / 100.0,
    ]
    lam_h = featured["expected_goals_lambda"]["home"]
    lam_a = featured["expected_goals_lambda"]["away"]
    cs_h = featured["clean_sheet_pct"]["home"]
    cs_a = featured["clean_sheet_pct"]["away"]

    # Illustrative prediction-market 3-way YES ask prices (e.g., sum = $1.045 across Home/Draw/Away YES tokens)
    # Replace this vector with live CLOB / orderbook ask prices from Polymarket Gamma API or Kalshi REST API:
    simulated_orderbook_yes_asks = [
        round(min(0.96, max(0.04, p_prior[0] * 1.03 + 0.015)), 3),
        round(min(0.96, max(0.04, p_prior[1] * 1.02 + 0.005)), 3),
        round(min(0.96, max(0.04, (1.0 - p_prior[0] - p_prior[1]) * 1.01 + 0.010)), 3),
    ]
    p_mkt, shin_z = shin_normalize_yes_prices(simulated_orderbook_yes_asks)
    d_kl = kl_divergence(p_prior, p_mkt)

    print("\n=== 2. Independent Historical Prior vs Prediction Market Orderbook ===")
    print(f"Expected Goals (λ) : {home_name} {lam_h:.2f} - {lam_a:.2f} {away_name} | Clean Sheet: {cs_h:.1f}% / {cs_a:.1f}%")
    print(f"Orderbook Overround: {(sum(simulated_orderbook_yes_asks) - 1.0) * 100:+.2f}% (Shin z = {shin_z:.5f}) | D_KL = {d_kl:.5f} nats\n")
    print(f"{'Outcome':<14} {'GoalPrior (Pure Score)':>24} {'Raw YES Ask':>14} {'Shin Fair Mkt':>16} {'Prior Delta':>14}")
    print("-" * 86)
    for label, pp, raw_q, pm in zip(["Home Win (1)", "Draw (X)", "Away Win (2)"], p_prior, simulated_orderbook_yes_asks, p_mkt):
        delta_bps = (pp - pm) * 100.0
        print(f"{label:<14} {pp * 100:>23.2f}% ${raw_q:>13.3f} {pm * 100:>15.2f}% {delta_bps:>+13.2f}%")

    print(f"\n6x6 Scoreline Heatmap & Seal Verification: {featured['links']['interactive_6x6_heatmap']}")

    print("\n=== 3. Unscheduled Cross-League What-If Funnel Check ===")
    what_if = mcp_call(
        "get_match_probabilities",
        {"home_team": "Arsenal", "away_team": "Flamengo", "lang": "en"},
        req_id=3,
    )
    if not what_if.get("in_active_schedule"):
        print("Unscheduled cross-confederation matchup cleanly routed to browser What-If Sandbox:")
        print(f"  -> {what_if.get('what_if_sandbox_url')}")


if __name__ == "__main__":
    main()
