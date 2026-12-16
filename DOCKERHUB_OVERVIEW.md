# GoalPrior MCP Server (`goalprior/mcp` · `ghcr.io/gmhdsj/goalprior-mcp`)

[![Website](https://img.shields.io/badge/Website-goalprior.com-0284c7)](https://goalprior.com)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25238369.svg)](https://doi.org/10.5281/zenodo.25238369)
[![MCP Registry](https://img.shields.io/badge/Official_MCP_Registry-com.goalprior%2Fmcp-10b981)](https://registry.modelcontextprotocol.io/v0/servers?search=goalprior)
[![PyPI package](https://img.shields.io/pypi/v/goalprior?color=3775a9&label=PyPI%20goalprior)](https://pypi.org/project/goalprior/)
[![JSR package](https://jsr.io/badges/@goalprior/math)](https://jsr.io/@goalprior/math)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/gmhdsj/goalprior-agent-starter/blob/main/LICENSE)

Official multi-architecture (`linux/amd64`, `linux/arm64`), non-root, **zero-dependency** Model Context Protocol (`MCP`) container for **[GoalPrior (`goalprior.com`)](https://goalprior.com)** — a pure historical football score statistical rating and objective probability engine built on **625,028 completed global matches (1995–2026)** across **13,762 canonical teams** and **853 competitions** (trilingual `EN` / `zh-CN` / `zh-HK`).

- **Zero API Keys & Zero Commercial Price Feeds**: Every probability is derived purely from 31 years of historical match scores, making GoalPrior an uncontaminated **Independent Bayesian Prior** for **Polymarket / Kalshi prediction market agents**, **FPL (Fantasy Premier League) Clean Sheet & expected-goal ($\lambda$) models**, and quantitative football research.
- **93,577-Match Blind Out-of-Sample Benchmark**: Verified multi-class **Log-Loss `1.02347`** and **Brier Score `0.20465`** (`100.0%` global fixture coverage), sealed prior to kickoff with canonical **`SHA-256` cryptographic digests**.

---

## 1. Quick Verification & Container Usage

```bash
# Instant version & health check (exits in <50ms, non-root UID 1000)
docker run --rm goalprior/mcp:latest --version
# Mirror on GitHub Container Registry:
docker run --rm ghcr.io/gmhdsj/goalprior-mcp:latest --version
```

### Connect to Claude Desktop, Cursor, VS Code, Cline, or Docker MCP Toolkit (`mcp.json`)

```json
{
  "mcpServers": {
    "goalprior": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "goalprior/mcp:latest"]
    }
  }
}
```

> **Tip (Zero-Container Remote HTTP Option)**: Modern Streamable HTTP MCP clients (`Claude Code`, `Cursor`, `Windsurf`, `VS Code`, `Gemini CLI`) can also connect directly without Docker via `https://goalprior.com/mcp`.

---

## 2. Read-Only MCP Tools & Resources

| Tool / Resource | Purpose | Key Outputs |
| :--- | :--- | :--- |
| `list_recent_schedule` | Query active `[-3d, +7d]` fixtures by UTC / UTC+8 date, competition ID, status, or multilingual keyword. | 1X2 %, inverse fair ratios (`1/P`), expected goals ($\lambda_H, \lambda_A$), FPL Clean Sheet %, Team 2+ Goals %, `SHA-256` seal, deep links. |
| `get_match_probabilities` | Full 360° $16\times 16$ Dixon-Coles ($\rho = -0.11$) probability sheet for a scheduled match (`pid` or `home_team` + `away_team`). | 1X2, Double Chance, balanced 0.25 Goal-Difference / Handicap & Totals ladders, 1H/2H & HT/FT 9-grid, H2H, pre-match `SHA-256` seal. |
| `search_team_or_league` | Multilingual entity search across 13,762 teams & 853 competitions (`EN` / `zh-CN` / `zh-HK` / aliases). | Global IPF attack ($\alpha$), defense ($\beta$), power index, effective sample ($N_{\text{eff}}$), competition home advantage ($\gamma$). |
| `get_power_rankings` | Retrieve Hierarchical Empirical Bayes IPF rankings separated into `'club'`, `'national'`, and `'youth'`. | Active ranked teams filterable by `league_id`, 3-letter `country_code` (`ENG`, `ESP`, `GER`, `BRA`, `JPN`...), and `power` / `attack` / `defense`. |
| `goalprior://manifest` | Active static bundle manifest resource. | Model snapshot date, `[-3d, +7d]` fixture counts, bundle `SHA-256` cryptographic digest. |
| `goalprior://ledger` | Out-of-sample blind calibration ledger resource. | 93,577-match 5-year blind Log-Loss (`1.02347`) decile calibration table & daily pre-match seal settlement ledger. |

> **Cross-League What-If Sandbox Routing**: `/mcp` serves pre-generated `[-3d, +7d]` scheduled fixtures with byte-identical `SHA-256` seals. When queried for unscheduled hypothetical matchups (e.g., *Arsenal vs Flamengo on neutral ground*), `get_match_probabilities` returns a pre-filled link to **[`https://goalprior.com/#tab=sandbox`](https://goalprior.com/#tab=sandbox)** where the full $16\times 16$ Dixon-Coles convolution runs locally in browser JS.

---

## 3. Container Security & Image Metadata

- **Base Image**: `node:22-alpine` (`linux/amd64`, `linux/arm64`)
- **Runtime Privileges**: Unprivileged non-root `USER node` (UID `1000`), zero third-party npm packages (`0` external `node_modules`), zero secrets or filesystem writes
- **MCP Registry OCI Ownership Annotation**: `io.modelcontextprotocol.server.name="com.goalprior/mcp"`
- **Environment Variables (Optional)**:
  - `GOALPRIOR_MCP_URL` (default: `https://goalprior.com/mcp`)

---

## 4. GoalPrior Ecosystem, SDKs & Academic Reference Links

- **Live Web Workbench & `6×6` Scoreline Heatmap**: [https://goalprior.com](https://goalprior.com)
- **Cross-League What-If Matchup Sandbox**: [https://goalprior.com/#tab=sandbox](https://goalprior.com/#tab=sandbox)
- **Mathematical Whitepaper & 93,577-Match Blind Benchmark**: [https://goalprior.com/methodology](https://goalprior.com/methodology)
- **31-Year Empirical Football Research Hub**: [https://goalprior.com/research](https://goalprior.com/research)
  - [Global Home Advantage ($\gamma$) Atlas & Ghost-Stadium Break ($n = 606,150$)](https://goalprior.com/research/global-home-advantage-atlas)
  - [Dixon–Coles ($\rho$) Low-Score Excess & Half-Time Inertia Audit ($n = 546,712$)](https://goalprior.com/research/low-score-excess-dixon-coles)
- **Stateless `Shin (1993)` 5-Method De-vig & Implied-$\lambda$ Solver**: [https://goalprior.com/shin-calculator](https://goalprior.com/shin-calculator)
- **CERN Zenodo Permanent Academic Monograph (`DOI`)**: [https://doi.org/10.5281/zenodo.25238369](https://doi.org/10.5281/zenodo.25238369)
- **Python Standard-Library Quant SDK (`PyPI`)**: [`pip install goalprior`](https://pypi.org/project/goalprior/)
- **TypeScript / Edge Math SDK (`JSR` & `npm`)**: [`jsr:@goalprior/math`](https://jsr.io/@goalprior/math) · [`@goalprior/math`](https://www.npmjs.com/package/@goalprior/math)
- **OpenAPI 3.0.3 & LLM Full Context**: [https://goalprior.com/openapi.json](https://goalprior.com/openapi.json) · [https://goalprior.com/llms-full.txt](https://goalprior.com/llms-full.txt)
- **Source Repository & Prediction Market Starter (MIT)**: [https://github.com/gmhdsj/goalprior-agent-starter](https://github.com/gmhdsj/goalprior-agent-starter)
