# GoalPrior MCP & Prediction Market AI Agent Starter (`goalprior-agent-starter`)

[![Website](https://img.shields.io/badge/Website-goalprior.com-0284c7)](https://goalprior.com)
[![MCP Transport](https://img.shields.io/badge/MCP-Streamable_HTTP_(Keyless)-10b981)](https://goalprior.com/mcp)
[![OpenAPI 3.0](https://img.shields.io/badge/OpenAPI-3.0.3-38bdf8)](https://goalprior.com/openapi.json)
[![Glama MCP](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter/badge)](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**GoalPrior ([goalprior.com](https://goalprior.com))** is a pure historical football score statistical rating and objective probability engine built exclusively on **625,028 completed global matches (1995–2026)** across **13,762 canonical teams** and **853 competitions** (trilingual `EN` / `zh-CN` / `zh-HK`).

Because **zero commercial price feeds are ever ingested**, GoalPrior serves as a mathematically clean **Independent Bayesian Prior** for **Polymarket / Kalshi prediction market agents**, **FPL (Fantasy Premier League) Clean Sheet & expected-goal ($\lambda$) models**, and quantitative football research—backed by a **93,577-match blind out-of-sample benchmark (`Log-Loss 1.02347`)** and **pre-match `SHA-256` cryptographic seals**.

---

## 1. Connect in 10 Seconds — Keyless Remote Streamable HTTP (`/mcp`)

No API key, no registration, and no local runtime installation required. Point any Streamable HTTP MCP client directly to **`https://goalprior.com/mcp`**:

### Claude Code (CLI)
```bash
claude mcp add --transport http goalprior https://goalprior.com/mcp
```

### Cursor / Windsurf / VS Code / Claude Desktop (`mcp.json`)
```json
{
  "mcpServers": {
    "goalprior": {
      "url": "https://goalprior.com/mcp"
    }
  }
}
```

### Legacy `stdio`-Only MCP Clients (Zero-Dependency Local Bridge)
If your MCP host only supports `stdio` subprocesses, use the included zero-dependency Node.js (>=18) bridge:
```json
{
  "mcpServers": {
    "goalprior": {
      "command": "npx",
      "args": ["-y", "github:gmhdsj/goalprior-agent-starter"]
    }
  }
}
```

---

## 2. Available Read-Only MCP Tools & Resources

| Tool / Resource | Purpose | Key Outputs |
| :--- | :--- | :--- |
| `list_recent_schedule` | Query fixtures in the active `[-3d, +7d]` window by UTC / UTC+8 date, competition ID, status, or multilingual keyword. | 1X2 %, expected goals ($\lambda_H, \lambda_A$), FPL Clean Sheet %, Team 2+ Goals %, top scorelines, `SHA-256` pre-match seal, deep links. |
| `get_match_probabilities` | Full 360° Dixon-Coles matrix summary for a scheduled match (`pid` or `home_team` + `away_team`). *Unscheduled cross-league matchups automatically return a pre-filled browser What-If Sandbox URL.* | 1X2, Double Chance, balanced Goal-Difference / Handicap & Totals baselines, 1H/2H & HT/FT 9-grid, recent H2H, cryptographic seal. |
| `search_team_or_league` | Search 13,762 teams and 853 competitions across English, Simplified/Traditional Chinese, abbreviations, and nicknames. | Global IPF attack ($\alpha$), defense ($\beta$), power index, effective sample size ($N_{\text{eff}}$), competition $\gamma$ home advantage. |
| `get_power_rankings` | Retrieve Hierarchical Empirical Bayes IPF rankings strictly separated into `'club'` (senior men's clubs), `'national'`, and `'youth'` (U21/B-teams). | Ranked teams filterable by `league_id`, 3-letter `country_code` (`ENG`, `ESP`, `GER`, `BRA`, `JPN`...), and `power` / `attack` / `defense`. |
| `goalprior://manifest` | Active static bundle manifest resource. | Model reference date, `[-3d, +7d]` schedule counts, bundle `SHA-256` seal. |
| `goalprior://ledger` | Out-of-sample calibration ledger resource. | 93,577-match blind Log-Loss (`1.02347`) & Brier (`0.20465`) decile calibration table + daily pre-match seal settlement ledger. |

> **Design Boundary (Read-Only Schedule MCP $\rightarrow$ Browser What-If Sandbox)**:
> The `/mcp` and `/api/v1/*` endpoints serve pre-generated `[-3d, +7d]` scheduled fixtures with byte-identical cryptographic seals. For arbitrary unscheduled or cross-confederation matchups (e.g., *Arsenal vs Flamengo on neutral ground*), `get_match_probabilities` returns a pre-filled link to **[`goalprior.com/#tab=sandbox`](https://goalprior.com/#tab=sandbox)**, where the full $16\times 16$ Dixon-Coles convolution runs 100% locally in your browser.

---

## 3. Inspect & Test Online on Glama

You can browse GoalPrior's live MCP schema on the **[Glama MCP Server Directory](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter)** and **[Glama Hosted MCP Connector](https://glama.ai/mcp/connectors/com.goalprior/mcp)** before configuring a local client:
- Browse all 4 read-only MCP tools, input schemas, and server quality metrics;
- Test live football probability and team rating queries directly in your browser using the **[Glama Online MCP Inspector](https://glama.ai/mcp/inspector)**.

---

## 4. Prediction Market Starter (Polymarket / Kalshi Independent Bayesian Prior)

Most sports prediction agents suffer from **circularity**: if your agent's prior is derived from commercial market lines, comparing it against Polymarket or Kalshi YES/NO orderbooks only measures cross-exchange latency rather than an independent fundamental signal.

GoalPrior provides a **100% score-only structural prior**:
1. **31-Year Connected-Graph Weighted IPF** ($\alpha_i, \beta_i$, 255-day exponential decay half-life) + **Hierarchical Empirical Bayes competition-tier shrinkage** + **Competition-specific Home Advantage ($\gamma_c$)**;
2. **$16\times 16$ Dixon-Coles Low-Score Correlation Matrix ($\rho = -0.11$)** verified blind across 93,577 league matches (2021–2026);
3. **Shin (1993) Orderbook Normalization** to strip bid-ask spread overround ($\sum q_i > 1$) from 3-way YES contract prices before computing KL-divergence and probability deltas.

### Run the Python Starter (Zero Dependencies — Python 3.9+ Stdlib Only)
```bash
python3 examples/polymarket_kalshi_prior.py
```

### Run the TypeScript Starter (Zero Dependencies — Node 22.6+ Native Type Stripping)
```bash
node --experimental-strip-types examples/polymarket_kalshi_prior.ts
```

---

## 5. Additional Discovery & Reference Endpoints

- **Interactive Web Workbench & `6×6` Heatmap**: [https://goalprior.com](https://goalprior.com)
- **Mathematical Whitepaper & 93,577-Match Blind Benchmark**: [https://goalprior.com/methodology](https://goalprior.com/methodology)
- **Stateless Shin (1993) De-vig & Implied-$\lambda$ Solver**: [https://goalprior.com/shin-calculator](https://goalprior.com/shin-calculator)
- **OpenAPI 3.0.3 Spec (ChatGPT Actions Ready)**: [https://goalprior.com/openapi.json](https://goalprior.com/openapi.json)
- **LLM & Agent Context Index**: [https://goalprior.com/llms.txt](https://goalprior.com/llms.txt) · [https://goalprior.com/.well-known/mcp/server-card.json](https://goalprior.com/.well-known/mcp/server-card.json)
- **Zero-Cookie Privacy Policy**: [https://goalprior.com/privacy](https://goalprior.com/privacy)
