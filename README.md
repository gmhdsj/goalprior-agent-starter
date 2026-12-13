# GoalPrior MCP, Agent Skill & Prediction Market Starter (`goalprior-mcp`)

[![Website](https://img.shields.io/badge/Website-goalprior.com-0284c7)](https://goalprior.com)
[![npm package](https://img.shields.io/npm/v/goalprior-mcp?color=cb3837&label=npm%20goalprior-mcp)](https://www.npmjs.com/package/goalprior-mcp)
[![MCP Registry](https://img.shields.io/badge/Official_MCP_Registry-com.goalprior%2Fmcp-10b981)](https://registry.modelcontextprotocol.io/v0/servers?search=goalprior)
[![Agent Skill](https://img.shields.io/badge/Agent_Skill-npx_skills_add-8b5cf6)](https://skills.sh)
[![Glama MCP](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter/badge)](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**GoalPrior ([goalprior.com](https://goalprior.com))** is a pure historical football score statistical rating and objective probability engine built exclusively on **625,028 completed global matches (1995–2026)** across **13,762 canonical teams** and **853 competitions** (trilingual `EN` / `zh-CN` / `zh-HK`).

Because **zero commercial price feeds are ever ingested**, GoalPrior serves as a mathematically clean **Independent Bayesian Prior** for **Polymarket / Kalshi prediction market agents**, **FPL (Fantasy Premier League) Clean Sheet & expected-goal ($\lambda$) models**, and quantitative football research—backed by a **93,577-match blind out-of-sample benchmark (`Log-Loss 1.02347`)** and **pre-match `SHA-256` cryptographic seals**.

---

## 1. Connect Any AI Agent in 10 Seconds (Zero API Keys)

### A. Agent Skill (`Claude Code`, `Cursor`, `Codex`, `Windsurf`, `Copilot`, `OpenClaw`)
```bash
npx skills add gmhdsj/goalprior-agent-starter
```

### B. Direct Streamable HTTP MCP (Remote, Zero Install)
Point any Streamable HTTP MCP client directly to **`https://goalprior.com/mcp`**:
```bash
# Claude Code CLI
claude mcp add --transport http goalprior https://goalprior.com/mcp
```
Or in `mcp.json` (Cursor / Windsurf / VS Code / Cline / Roo Code / LobeChat):
```json
{
  "mcpServers": {
    "goalprior": {
      "url": "https://goalprior.com/mcp"
    }
  }
}
```

### C. `npx` Zero-Dependency `stdio` MCP Package (`Claude Desktop`, `Cline`, `Cherry Studio`, `Continue`, `Zed`)
```json
{
  "mcpServers": {
    "goalprior": {
      "command": "npx",
      "args": ["-y", "goalprior-mcp"]
    }
  }
}
```

### D. Claude Code Native Plugin & Google Gemini CLI Extension
```bash
# Claude Code Plugin Marketplace (bundles remote /mcp + SKILL.md)
/plugin marketplace add gmhdsj/goalprior-agent-starter
/plugin install goalprior@goalprior

# Google Gemini CLI Extension
gemini extensions install https://github.com/gmhdsj/goalprior-agent-starter

# DeepSeek Harness (dsh) Native Plugin
dsh plugin --profile web add dsh-goalprior
```

### E. Python / `uvx` Zero-Dependency Bridge & Client
```bash
uvx --from git+https://github.com/gmhdsj/goalprior-agent-starter goalprior-mcp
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

## 5. Multi-Protocol AI & LLM Discovery Endpoints

- **Interactive Web Workbench & `6×6` Heatmap**: [https://goalprior.com](https://goalprior.com)
- **Live Featured Schedule & Top 25 IPF Rankings for LLMs**: [https://goalprior.com/llms-full.txt](https://goalprior.com/llms-full.txt) · [https://goalprior.com/llms.txt](https://goalprior.com/llms.txt)
- **A2A Agent Card & Agent Skills Discovery**: [https://goalprior.com/.well-known/agent-card.json](https://goalprior.com/.well-known/agent-card.json) · [https://goalprior.com/.well-known/agent-skills/index.json](https://goalprior.com/.well-known/agent-skills/index.json)
- **MCP Server Card & OpenAPI 3.0.3 Spec**: [https://goalprior.com/.well-known/mcp/server-card.json](https://goalprior.com/.well-known/mcp/server-card.json) · [https://goalprior.com/openapi.json](https://goalprior.com/openapi.json)
- **Mathematical Whitepaper & 93,577-Match Blind Benchmark**: [https://goalprior.com/methodology](https://goalprior.com/methodology)
- **Stateless Shin (1993) De-vig & Implied-$\lambda$ Solver**: [https://goalprior.com/shin-calculator](https://goalprior.com/shin-calculator)
- **Zero-Cookie Privacy Policy**: [https://goalprior.com/privacy](https://goalprior.com/privacy)
