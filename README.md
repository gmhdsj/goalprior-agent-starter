# GoalPrior Python & TypeScript Quant SDK, MCP Server & Prediction Market Starter (`goalprior` / `@goalprior/math` / `goalprior-mcp`)

<!-- mcp-name: com.goalprior/mcp -->

[![Website](https://img.shields.io/badge/Website-goalprior.com-0284c7)](https://goalprior.com)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25238369.svg)](https://doi.org/10.5281/zenodo.25238369)
[![PyPI package](https://img.shields.io/pypi/v/goalprior?color=3775a9&label=PyPI%20goalprior)](https://pypi.org/project/goalprior/)
[![JSR package](https://jsr.io/badges/@goalprior/math)](https://jsr.io/@goalprior/math)
[![npm math](https://img.shields.io/npm/v/@goalprior/math?color=cb3837&label=npm%20%40goalprior%2Fmath)](https://www.npmjs.com/package/@goalprior/math)
[![npm mcp](https://img.shields.io/npm/v/goalprior-mcp?color=cb3837&label=npm%20goalprior-mcp)](https://www.npmjs.com/package/goalprior-mcp)
[![Docker Hub](https://img.shields.io/docker/v/goalprior/mcp?sort=semver&logo=docker&logoColor=white&label=Docker%20Hub%20goalprior%2Fmcp&color=2496ed)](https://hub.docker.com/r/goalprior/mcp)
[![Container GHCR](https://img.shields.io/badge/GHCR-ghcr.io%2Fgmhdsj%2Fgoalprior--mcp-2496ed?logo=github&logoColor=white)](https://github.com/gmhdsj/goalprior-agent-starter/pkgs/container/goalprior-mcp)
[![MCP Registry](https://img.shields.io/badge/Official_MCP_Registry-com.goalprior%2Fmcp-10b981)](https://registry.modelcontextprotocol.io/v0/servers?search=goalprior)
[![Agent Skill](https://img.shields.io/badge/Agent_Skill-npx_skills_add-8b5cf6)](https://www.skills.sh/gmhdsj/goalprior-agent-starter)
[![Glama MCP](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter/badge)](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/gmhdsj/goalprior-agent-starter/blob/main/LICENSE)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gmhdsj-goalprior-agent-starter-e2e18d4d/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gmhdsj-goalprior-agent-starter-e2e18d4d)

**GoalPrior ([goalprior.com](https://goalprior.com))** is a pure historical football score statistical rating and objective probability engine built exclusively on **625,028 completed global matches (1995–2026)** across **13,762 canonical teams** and **853 competitions** (trilingual `EN` / `zh-CN` / `zh-HK`).

Because **zero commercial price feeds are ever ingested**, GoalPrior serves as a mathematically clean **Independent Bayesian Prior** for **Polymarket / Kalshi prediction market agents**, **FPL (Fantasy Premier League) Clean Sheet & expected-goal ($\lambda$) models**, and quantitative football research—backed by a **93,577-match blind out-of-sample benchmark (`Log-Loss 1.02347`)** and **pre-match `SHA-256` cryptographic seals**.

---

## 1. Python SDK Quickstart (`pip install goalprior` — Zero Dependencies)

`goalprior` is a **100% pure Python 3.9+ standard-library package** (`py.typed`, zero third-party dependencies):

```bash
pip install goalprior
```

```python
from goalprior import (
    dixon_coles_matrix,
    dixon_coles_summary,
    fetch_match_prior,
    fetch_schedule_priors,
    invert_1x2_to_lambdas,
    shin_devig,
)

# 1) 5-Method Shin (1993) Normalization (accepts decimal > 1.0 OR Polymarket/Kalshi YES prices in (0, 1))
norm = shin_devig([0.51, 0.27, 0.26])  # 4.0% orderbook overround
print(norm["shin_z"], norm["methods"]["shin"]["probs_pct"])

# 2) Exact 16x16 Dixon-Coles Low-Score Correlation Matrix (rho = -0.11) + FPL Clean Sheet %
mat_16x16 = dixon_coles_matrix(1.72, 0.98, rho=-0.11)
summary = dixon_coles_summary(1.72, 0.98, rho=-0.11)
print(summary["probs_1x2"], summary["clean_sheet"], summary["balanced_handicap"])

# 3) 2D Newton-Raphson Inversion: Normalized (P_home, P_away) -> Implied (lambda_H, lambda_A)
lh, la = invert_1x2_to_lambdas(0.52, 0.23)

# 4) Live [-3d, +7d] Pre-Match SHA-256 Sealed Priors & Cross-League What-If Sandbox Routing
upcoming = fetch_schedule_priors(status="scheduled", limit=10)
prior = fetch_match_prior("Arsenal", "Flamengo")
if not prior["in_active_schedule"]:
    # Unscheduled cross-confederation matchups automatically return a pre-filled browser sandbox URL:
    print(prior["what_if_sandbox_url"])  # https://goalprior.com/#tab=sandbox&home=...&away=...&src=pypi
```

### TypeScript / Deno / Cloudflare Workers / Browser Math SDK (`@goalprior/math` — JSR & npm)

`@goalprior/math` ([`packages/math`](./packages/math)) is the zero-dependency TypeScript mathematical kernel (`16×16` Dixon-Coles matrix, 5-method `Shin (1993)` solver, 2D Newton-Raphson implied-$\lambda$ & Clean Sheet % solver, and universal `fetch` client):

```bash
npx jsr add @goalprior/math
# or: deno add jsr:@goalprior/math
# or: npm install @goalprior/math
```

```ts
import {
  dixonColesSummary,
  fetchMatchPrior,
  invert1x2WithCleanSheets,
  shinDevig,
} from "@goalprior/math";

const norm = shinDevig([0.51, 0.27, 0.26]);
const implied = invert1x2WithCleanSheets(norm.methods.shin.probs[0], norm.methods.shin.probs[2]);
const summary = dixonColesSummary(1.72, 0.98, { rho: -0.11 });
const prior = await fetchMatchPrior("Arsenal", "Flamengo");
```

---

## 2. Connect Any AI Agent in 10 Seconds (Zero API Keys)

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

### C. Python `uvx` / `pip`, Node `npx`, or Multi-Arch Docker `stdio` Container (`Claude Desktop`, `Cline`, `Cherry Studio`, `Continue`, `Zed`, `Docker MCP Toolkit`)
```bash
# Python uvx (from official PyPI)
uvx goalprior --version
uvx --from goalprior goalprior-mcp --version

# Node npx (from official npm)
npx -y goalprior-mcp --version

# Multi-Arch OCI Container (linux/amd64 & linux/arm64, non-root, zero dependencies)
docker run --rm goalprior/mcp:latest --version
# GHCR mirror: docker run --rm ghcr.io/gmhdsj/goalprior-mcp:latest --version
```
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

---

## 3. Available Read-Only MCP Tools & Resources

| Tool / Resource | Purpose | Key Outputs |
| :--- | :--- | :--- |
| `list_recent_schedule` | Query fixtures in the active `[-3d, +7d]` window by UTC / UTC+8 date, competition ID, status, or multilingual keyword. | 1X2 %, expected goals ($\lambda_H, \lambda_A$), FPL Clean Sheet %, Team 2+ Goals %, top scorelines, `SHA-256` pre-match seal, deep links. |
| `get_match_probabilities` | Full 360° Dixon-Coles matrix summary for a scheduled match (`pid` or `home_team` + `away_team`). *Unscheduled cross-league matchups automatically return a pre-filled browser What-If Sandbox URL.* | 1X2, Double Chance, balanced Goal-Difference / Handicap & Totals baselines, 1H/2H & HT/FT 9-grid, recent H2H, cryptographic seal. |
| `search_team_or_league` | Search 13,762 teams and 853 competitions across English, Simplified/Traditional Chinese, abbreviations, and nicknames. | Global IPF attack ($\alpha$), defense ($\beta$), power index, effective sample size ($N_{\text{eff}}$), competition $\gamma$ home advantage. |
| `get_power_rankings` | Retrieve Hierarchical Empirical Bayes IPF rankings strictly separated into `'club'` (senior men's clubs), `'national'`, and `'youth'` (U21/B-teams). | Ranked teams filterable by `league_id`, 3-letter `country_code` (`ENG`, `ESP`, `GER`, `BRA`, `JPN`...), and `power` / `attack` / `defense`. |
| `goalprior://manifest` | Active static bundle manifest resource. | Model reference date, `[-3d, +7d]` schedule counts, bundle `SHA-256` seal. |
| `goalprior://ledger` | Out-of-sample calibration ledger resource. | 93,577-match blind Log-Loss (`1.02347`) & Brier (`0.20465`) decile calibration table + daily pre-match seal settlement ledger. |

> **Design Boundary (Read-Only Schedule MCP $\rightarrow$ Browser What-If Sandbox)**:
> The `/mcp` and `/api/v1/*` endpoints serve pre-generated `[-3d, +7d]` scheduled fixtures with byte-identical cryptographic seals. For arbitrary unscheduled or cross-confederation matchups (e.g., *Arsenal vs Flamengo on neutral ground*), `get_match_probabilities` and `fetch_match_prior()` return a pre-filled link to **[`goalprior.com/#tab=sandbox`](https://goalprior.com/#tab=sandbox)**, where the full $16\times 16$ Dixon-Coles convolution runs 100% locally in your browser.

---

## 4. Inspect & Test Online on Glama

You can browse GoalPrior's live MCP schema on the **[Glama MCP Server Directory](https://glama.ai/mcp/servers/gmhdsj/goalprior-agent-starter)** and **[Glama Hosted MCP Connector](https://glama.ai/mcp/connectors/com.goalprior/mcp)** before configuring a local client:
- Browse all 4 read-only MCP tools, input schemas, and server quality metrics;
- Test live football probability and team rating queries directly in your browser using the **[Glama Online MCP Inspector](https://glama.ai/mcp/inspector)**.

---

## 5. Prediction Market Starter (Polymarket / Kalshi Independent Bayesian Prior)

Most sports prediction agents suffer from **circularity**: if your agent's prior is derived from commercial market lines, comparing it against Polymarket or Kalshi YES/NO orderbooks only measures cross-exchange latency rather than an independent fundamental signal.

GoalPrior provides a **100% score-only structural prior**:
1. **31-Year Connected-Graph Weighted IPF** ($\alpha_i, \beta_i$, 255-day exponential decay half-life) + **Hierarchical Empirical Bayes competition-tier shrinkage** + **Competition-specific Home Advantage ($\gamma_c$)**;
2. **$16\times 16$ Dixon-Coles Low-Score Correlation Matrix ($\rho = -0.11$)** verified blind across 93,577 league matches (2021–2026);
3. **Shin (1993) Orderbook Normalization** to strip bid-ask spread overround ($\sum q_i > 1$) from 3-way YES contract prices before computing KL-divergence and probability deltas.

```bash
python3 examples/polymarket_kalshi_prior.py
node --experimental-strip-types examples/polymarket_kalshi_prior.ts
```

---

## 6. Research, Whitepaper, Academic Citation & Discovery Endpoints

- **CERN Zenodo Academic Technical Monograph & Aggregate Supplement (`DOI`)**: [https://doi.org/10.5281/zenodo.25238369](https://doi.org/10.5281/zenodo.25238369) (Concept DOI: [`10.5281/zenodo.25238368`](https://doi.org/10.5281/zenodo.25238368))
- **Interactive Web Workbench & `6×6` Heatmap**: [https://goalprior.com](https://goalprior.com)
- **Mathematical Whitepaper & 93,577-Match Blind Benchmark**: [https://goalprior.com/methodology](https://goalprior.com/methodology)
- **31-Year Empirical Football Research Stories**: [https://goalprior.com/research](https://goalprior.com/research)
- **Stateless Shin (1993) De-vig & Implied-$\lambda$ Solver**: [https://goalprior.com/shin-calculator](https://goalprior.com/shin-calculator)
- **Live Featured Schedule & Top 25 IPF Rankings for LLMs**: [https://goalprior.com/llms-full.txt](https://goalprior.com/llms-full.txt) · [https://goalprior.com/llms.txt](https://goalprior.com/llms.txt)
- **A2A Agent Card & Agent Skills Discovery**: [https://goalprior.com/.well-known/agent-card.json](https://goalprior.com/.well-known/agent-card.json) · [https://goalprior.com/.well-known/agent-skills/index.json](https://goalprior.com/.well-known/agent-skills/index.json)
- **MCP Server Card & OpenAPI 3.0.3 Spec**: [https://goalprior.com/.well-known/mcp/server-card.json](https://goalprior.com/.well-known/mcp/server-card.json) · [https://goalprior.com/openapi.json](https://goalprior.com/openapi.json)
- **Zero-Cookie Privacy Policy**: [https://goalprior.com/privacy](https://goalprior.com/privacy)

```bibtex
@techreport{goalprior_monograph_2026,
  title       = {GoalPrior: Connected-Graph Iterative Proportional Fitting, Hierarchical Empirical Bayes Shrinkage, Global Home Advantage ($\gamma$) Atlas, and Dixon--Coles ($\rho$) Low-Score Correlation Across 31 Years of Global Football Scores (1995--2026)},
  author      = {{GoalPrior Quantitative Football Research}},
  institution = {GoalPrior (goalprior.com)},
  year        = {2026},
  month       = {dec},
  doi         = {10.5281/zenodo.25238369},
  url         = {https://goalprior.com/methodology}
}
```
