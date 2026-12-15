# `@goalprior/math` — Pure Football Probability Math Kernel & Client

[![JSR](https://jsr.io/badges/@goalprior/math)](https://jsr.io/@goalprior/math)
[![JSR Score](https://jsr.io/badges/@goalprior/math/score)](https://jsr.io/@goalprior/math/score)
[![npm version](https://img.shields.io/npm/v/@goalprior/math?color=cb3837&label=npm%20%40goalprior%2Fmath)](https://www.npmjs.com/package/@goalprior/math)
[![Website](https://img.shields.io/badge/Website-goalprior.com-0284c7)](https://goalprior.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/gmhdsj/goalprior-agent-starter/blob/main/LICENSE)

Zero-dependency, multi-runtime TypeScript mathematical engine powering **[GoalPrior (`goalprior.com`)](https://goalprior.com)** — built on **31 years of completed global football matches (1995–2026: 625,028 matches, 13,762 canonical teams, 853 competitions)** with **zero commercial price feeds**.

Runs natively with **zero external dependencies** across **Deno**, **Node.js 18+**, **Bun**, **Cloudflare Workers (`workerd`)**, and **Browsers**.

---

## 1. Installation

```bash
# JSR (Node.js / npm / pnpm / Yarn / Bun / Deno)
npx jsr add @goalprior/math
deno add jsr:@goalprior/math
bunx jsr add @goalprior/math

# Official npm registry
npm install @goalprior/math
```

---

## 2. Quickstart Examples

### A. 5-Method Hyun Song Shin (1993) Normalization (`@goalprior/math/devig`)

Normalize either decimal multipliers (`> 1.0`) or 3-way **Polymarket / Kalshi** prediction-market YES ask prices in `(0, 1)` to strip bid-ask spread overround ($\sum q_i > 1$):

```ts
import { klDivergence, shinDevig } from "@goalprior/math";

// Accepts prediction-market YES prices in (0, 1) OR decimal multipliers > 1.0
const norm = shinDevig([0.51, 0.27, 0.26]); // 4.0% orderbook overround
console.log(norm.overround_pct);             // 4
console.log(norm.shin_z);                    // Endogenous informed-flow share z
console.log(norm.methods.shin.probs_pct);    // [49.498, 25.568, 24.934]

// Compare against GoalPrior's independent 31-year historical score prior (KL in nats)
const kl = klDivergence([0.502, 0.251, 0.247], norm.methods.shin.probs);
```

Try the interactive browser version at **[goalprior.com/shin-calculator](https://goalprior.com/shin-calculator)**.

### B. `16×16` Dixon-Coles Scoreline Matrix & 2D Newton Implied-$\lambda$ Solver (`@goalprior/math/dixon-coles`)

Compute exact normalized $16\times 16$ bivariate scoreline distributions ($\rho = -0.11$), **FPL Clean Sheet %** ($P(\text{opponent goals} = 0)$), zero-margin quarter-line (`0.25`-step) Goal-Difference / Totals baselines, or invert normalized `1X2` probabilities back into implied $(\hat{\lambda}_H, \hat{\lambda}_A)$:

```ts
import {
  dixonColesMatrix,
  dixonColesSummary,
  generateFullProbabilitySheet,
  invert1x2WithCleanSheets,
} from "@goalprior/math";

// 1) Exact 16x16 Dixon-Coles matrix & statistical summary
const matrix = dixonColesMatrix(1.72, 0.98, { rho: -0.11 });
const summary = dixonColesSummary(1.72, 0.98, { rho: -0.11 });
console.log(summary.probs_1x2);         // { home: 0.54325, draw: 0.24497, away: 0.21178 }
console.log(summary.clean_sheet);       // { home: 0.37124, away: 0.17572 }
console.log(summary.balanced_handicap); // Balanced 0.25-increment line & fair 1/P ratios

// 2) 2D Newton-Raphson inversion: (P_home, P_away) -> (lambda_H, lambda_A) + Clean Sheet %
const implied = invert1x2WithCleanSheets(0.52, 0.23, -0.11);
console.log(implied.lambda_home, implied.lambda_away, implied.clean_sheet);

// 3) Full 360-degree zero-margin probability sheet (7-rung 0.25 ladders, 1H/2H & HT/FT 9-grid)
const sheet = generateFullProbabilitySheet(1.72, 0.98);
```

### C. Keyless Read-Only Schedule Priors & What-If Sandbox Client (`@goalprior/math/client`)

Query pre-generated `[-3d, +7d]` fixtures sealed with pre-match `SHA-256` digests, or automatically route unscheduled cross-confederation matchups to the local browser What-If Sandbox:

```ts
import { fetchMatchPrior, fetchPowerRankings, fetchSchedulePriors } from "@goalprior/math";

const upcoming = await fetchSchedulePriors({ status: "scheduled", limit: 10 });
const clubs = await fetchPowerRankings({ category: "club", limit: 10 });

const prior = await fetchMatchPrior("Arsenal", "Flamengo");
if (!prior.in_active_schedule) {
  // Unscheduled cross-league matchups return a pre-filled client-side sandbox link:
  console.log(prior.what_if_sandbox_url);
  // -> https://goalprior.com/#tab=sandbox&home=12338735&away=...&src=jsr
}
```

---

## 3. Subpath Exports

| Subpath | Module Responsibility |
| :--- | :--- |
| `@goalprior/math` | Unified entrypoint re-exporting all math solvers, types, and the read-only client. |
| `@goalprior/math/devig` | 5-method `Shin (1993)`, Power, Consensus, Multiplicative, Additive normalization & `klDivergence`. |
| `@goalprior/math/dixon-coles` | `16×16` Dixon-Coles / Poisson / Negative Binomial matrix, `0.25` handicap/totals ladders, 2D Newton $(\hat{\lambda}_H, \hat{\lambda}_A)$ & Clean Sheet % solver. |
| `@goalprior/math/client` | Universal `fetch` client for `https://goalprior.com/api/v1/*` and Streamable HTTP `https://goalprior.com/mcp`. |

---

## 4. Mathematical Whitepaper & 31-Year Empirical Research

- **Interactive Workbench & Cross-League What-If Sandbox**: [https://goalprior.com](https://goalprior.com)
- **Stateless Shin (1993) & 2D Newton Implied-$\lambda$ Calculator**: [https://goalprior.com/shin-calculator](https://goalprior.com/shin-calculator)
- **Mathematical Whitepaper & 93,577-Match Out-of-Sample Blind Benchmark (`Log-Loss 1.02347`)**: [https://goalprior.com/methodology](https://goalprior.com/methodology)
- **31-Year Empirical Football Research Hub**: [https://goalprior.com/research](https://goalprior.com/research)
  - *Issue #01 — Global Home Advantage ($\gamma$) Atlas Across 853 Competitions ($n = 606,150$)*: [https://goalprior.com/research/global-home-advantage-atlas](https://goalprior.com/research/global-home-advantage-atlas)
  - *Issue #02 — Why 0-0 & 1-1 Beat Independent Poisson: 31-Year Dixon-Coles ($\rho$) Audit ($n = 546,712$)*: [https://goalprior.com/research/low-score-excess-dixon-coles](https://goalprior.com/research/low-score-excess-dixon-coles)
- **Keyless Streamable HTTP MCP & Full LLM Context**: `https://goalprior.com/mcp` · [https://goalprior.com/llms-full.txt](https://goalprior.com/llms-full.txt)
