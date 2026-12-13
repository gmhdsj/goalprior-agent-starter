/**
 * GoalPrior Independent Bayesian Prior Starter for Prediction Market Agents (TypeScript / Node 18+).
 *
 * Run directly with zero npm installs on Node 22.6+:
 *   node --experimental-strip-types examples/polymarket_kalshi_prior.ts
 */

const MCP_URL = "https://goalprior.com/mcp";

interface MatchCard {
  pid: number;
  kickoff_utc: string | null;
  competition: { id: number; name: string };
  home_team: { id: number; name: string; power_index: number };
  away_team: { id: number; name: string; power_index: number };
  expected_goals_lambda: { home: number; away: number };
  probabilities_1x2_pct: { home: number; draw: number; away: number };
  clean_sheet_pct: { home: number; away: number };
  pre_match_seal_sha256: string;
  links: { match_diagnostic_page: string; interactive_6x6_heatmap: string };
}

async function callGoalPriorMcp<T>(name: string, args: Record<string, unknown>, id = 1): Promise<T> {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": "goalprior-agent-starter-ts/2.0.0",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${MCP_URL}`);
  const rpc = (await res.json()) as {
    result?: { structuredContent?: T; content?: Array<{ text: string }> };
    error?: { code: number; message: string };
  };
  if (rpc.error) throw new Error(`MCP error ${rpc.error.code}: ${rpc.error.message}`);
  if (rpc.result?.structuredContent) return rpc.result.structuredContent;
  return JSON.parse(rpc.result?.content?.[0]?.text ?? "{}") as T;
}

/** Shin (1993) asymmetric-information normalization for prediction market YES prices (sum >= 1). */
function shinNormalizeYesPrices(rawYes: number[]): { probs: number[]; z: number } {
  const s = rawYes.reduce((a, b) => a + b, 0);
  if (s <= 1.000001) return { probs: rawYes.map((q) => q / s), z: 0 };

  const evalAt = (z: number) => {
    const denom = 2 * (1 - z);
    return rawYes.map((q) => (Math.sqrt(Math.max(0, z * z + (4 * (1 - z) * q * q) / s)) - z) / denom);
  };

  let lo = 0;
  let hi = 0.99;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    const sum = evalAt(mid).reduce((a, b) => a + b, 0);
    if (sum > 1) lo = mid;
    else hi = mid;
  }
  const z = 0.5 * (lo + hi);
  const p = evalAt(z);
  const tot = p.reduce((a, b) => a + b, 0);
  return { probs: p.map((x) => x / tot), z };
}

async function main() {
  const sched = await callGoalPriorMcp<{
    anchor_date: string;
    active_window: { start: string; end: string };
    matches: MatchCard[];
  }>("list_recent_schedule", { status: "scheduled", lang: "en", limit: 15 }, 1);

  const pool = sched.matches.length > 0 ? sched.matches : [];
  if (pool.length === 0) {
    console.log("No scheduled fixtures found in current window.");
    return;
  }

  const featured = [...pool].sort(
    (a, b) => b.home_team.power_index + b.away_team.power_index - (a.home_team.power_index + a.away_team.power_index),
  )[0];

  const pPrior = [
    featured.probabilities_1x2_pct.home / 100,
    featured.probabilities_1x2_pct.draw / 100,
    featured.probabilities_1x2_pct.away / 100,
  ];

  // Replace with live Polymarket CLOB / Kalshi orderbook YES ask prices:
  const sampleOrderbookYesAsks = [
    Number(Math.min(0.96, pPrior[0] * 1.03 + 0.015).toFixed(3)),
    Number(Math.min(0.96, pPrior[1] * 1.02 + 0.005).toFixed(3)),
    Number(Math.min(0.96, pPrior[2] * 1.01 + 0.01).toFixed(3)),
  ];
  const { probs: pMkt, z } = shinNormalizeYesPrices(sampleOrderbookYesAsks);

  console.log(`[${featured.competition.name}] ${featured.home_team.name} vs ${featured.away_team.name} (PID=${featured.pid})`);
  console.log(`Kickoff UTC : ${featured.kickoff_utc} | SHA-256 Seal: ${featured.pre_match_seal_sha256}`);
  console.log(
    `Expected λ  : ${featured.expected_goals_lambda.home.toFixed(2)} : ${featured.expected_goals_lambda.away.toFixed(2)} | Clean Sheet: ${featured.clean_sheet_pct.home}% / ${featured.clean_sheet_pct.away}% | Shin z=${z.toFixed(5)}`,
  );
  console.table(
    ["Home Win (1)", "Draw (X)", "Away Win (2)"].map((outcome, i) => ({
      Outcome: outcome,
      "GoalPrior (%)": (pPrior[i] * 100).toFixed(2) + "%",
      "Market YES Ask ($)": sampleOrderbookYesAsks[i].toFixed(3),
      "Shin Fair Market (%)": (pMkt[i] * 100).toFixed(2) + "%",
      "Prior Delta (pp)": ((pPrior[i] - pMkt[i]) * 100 >= 0 ? "+" : "") + ((pPrior[i] - pMkt[i]) * 100).toFixed(2) + "%",
    })),
  );
  console.log(`6x6 Scoreline Heatmap: ${featured.links.interactive_6x6_heatmap}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
