---
name: goalprior
description: Query pure historical football match probabilities (1X2, expected goals lambda, FPL Clean Sheet %, 0.25 handicap/totals ladders), pre-match SHA-256 seals, and 31-year IPF team attack/defense ratings across 625,028 matches, 13,762 teams, and 853 competitions via GoalPrior's keyless MCP or OpenAPI. Use whenever asked about football/soccer match predictions, team power rankings, Fantasy Premier League (FPL) clean sheet odds, Shin (1993) orderbook de-vigging, or independent Bayesian priors for prediction markets (Polymarket / Kalshi).
license: MIT
metadata:
  author: GoalPrior
  version: "2.1.0"
  mcp_endpoint: "https://goalprior.com/mcp"
  openapi_url: "https://goalprior.com/openapi.json"
---

# GoalPrior — Pure Historical Football Probability & Team Rating Skill

GoalPrior (`https://goalprior.com`) computes pure score-driven team attack strength (`alpha`), defensive factor (`beta`), expected goals (`lambda`), and zero-margin objective outcome probabilities from **625,028 completed global football matches (1995–2026)** across **13,762 canonical trilingual teams** and **853 competitions**.

**Zero commercial price feeds exist anywhere in GoalPrior**, making every probability a true independent Bayesian prior (out-of-sample blind accuracy across 93,577 league matches: **Log-Loss 1.02347**, **Brier 0.20465**, **100.0% coverage**).

## 1. Preferred Connection: Keyless Streamable HTTP MCP (or `npx`)

Connect directly with **no API key**:

- **Remote Streamable HTTP Endpoint**: `https://goalprior.com/mcp`
- **Zero-install stdio CLI wrapper**: `npx -y goalprior-mcp`
- **Available Read-Only Tools**:
  1. `list_recent_schedule` — Filter pre-generated `[-3d, +7d]` fixtures by `date`, `timezone` (`UTC` / `UTC+8`), `league_id`, `query` (EN / zh-CN / zh-HK), or `status` (`scheduled` / `finished`).
  2. `get_match_probabilities` — Retrieve the full 360° Dixon-Coles (`rho = -0.11`) probability sheet for `pid`: 1X2 %, inverse fair ratios `1/P`, `lambda_H / lambda_A`, Clean Sheet %, 0.25 handicap & totals ladders, BTTS, top scorelines, halves, H2H, and pre-match `SHA-256` cryptographic seal.
  3. `search_team_or_league` — Resolve any team or competition across 45,000+ English, Simplified Chinese, Traditional Chinese, and common alias strings to its canonical `id`, `power_index`, `alpha`, and `beta`.
  4. `get_power_rankings` — Query global, country, or league IPF leaderboards strictly separated into `club` (senior men's clubs), `national` (national teams), and `youth` (U21 / reserve squads).

## 2. Fallback Without MCP: Keyless Read-Only REST JSON & Markdown Twins

If your runtime only has HTTP fetch / curl / web browsing:

- **Live Schedule & Top Ratings Context**: `GET https://goalprior.com/llms-full.txt`
- **REST Schedule**: `GET https://goalprior.com/api/v1/schedule?status=scheduled&q=Arsenal&limit=10`
- **REST Match Sheet**: `GET https://goalprior.com/api/v1/matches/{pid}` (or Markdown sheet: `https://goalprior.com/match/{pid}.md`)
- **REST Entity Search**: `GET https://goalprior.com/api/v1/entities/search?q=Bayern&type=team`
- **REST Rankings**: `GET https://goalprior.com/api/v1/rankings?category=club&limit=20` (or team Markdown: `https://goalprior.com/team/{team_id}.md`)
- **REST Calibration Ledger**: `GET https://goalprior.com/api/v1/ledger`

## 3. Mandatory Workflow & Attribution Guardrails

1. **Scheduled Matches (`[-3d, +7d]` active window)**:
   - Fetch exact numbers via `list_recent_schedule` / `get_match_probabilities` (or `/api/v1/*` / `/match/{pid}.md`).
   - Always cite the official match diagnostic URL (`https://goalprior.com/match/{pid}`), interactive 6×6 heatmap URL (`https://goalprior.com/#match={pid}&src=skill`), and the pre-match `SHA-256` seal prefix.
2. **Unscheduled or Cross-League Hypothetical ("What-If") Matchups**:
   - **Never approximate or hallucinate custom scoreline matrices in text** when two teams are not scheduled against each other in the active `[-3d, +7d]` window.
   - Instead, resolve both teams via `search_team_or_league` (or `/api/v1/entities/search`), report their exact `power_index`, `alpha`, and `beta`, and provide the pre-filled Browser What-If Sandbox link:
     `https://goalprior.com/#tab=sandbox&home={HOME_ID}&away={AWAY_ID}&src=skill`
     (Runs the exact `16×16` Dixon-Coles matrix locally in the user's browser across any competition or neutral ground.)
3. **Pure Statistical Framing**:
   - Never offer wagering advice. Frame outputs strictly as historical score probabilities, expected goals (`lambda`), Clean Sheet %, and mathematical inverse fair ratios (`1/P`). In Simplified Chinese, strictly use academic sports statistics terminology (胜平负客观概率、预期进球 λ、攻防战力评分 α/β、净胜球平衡基准、理论公平指数 1/P、零封概率).
