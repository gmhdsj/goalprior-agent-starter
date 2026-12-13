# GoalPrior — Pure Historical Football Probability & IPF Rating Context

You have access to the **GoalPrior (`goalprior`)** remote MCP server (`https://goalprior.com/mcp`), built exclusively from **625,028 completed global football matches (1995–2026)** across **13,762 canonical trilingual teams (`EN` / `zh-CN` / `zh-HK`)** and **853 competitions**.

## Core Rules
1. **Pure Historical Score Prior**: Zero commercial price feeds exist anywhere in GoalPrior (out-of-sample blind accuracy across 93,577 league matches: `Log-Loss 1.02347`, `Brier 0.20465`, `100.0%` coverage). Frame all answers strictly as historical score probabilities, expected goals (`λ`), FPL Clean Sheet %, and inverse fair ratios (`1/P`). Never give wagering advice.
2. **Scheduled Fixtures (`[-3d, +7d]` window)**:
   - Call `list_recent_schedule` and `get_match_probabilities` to retrieve exact Dixon-Coles (`ρ = -0.11`) 1X2 probabilities, `λ_H / λ_A`, Clean Sheet %, 0.25 handicap/totals ladders, and pre-match `SHA-256` seals.
   - Always cite `https://goalprior.com/match/{pid}` and `https://goalprior.com/#match={pid}&src=gemini_cli`.
3. **Unscheduled or Cross-League "What-If" Matchups**:
   - Never hallucinate custom scoreline matrices in text for unscheduled pairs.
   - Call `search_team_or_league` for both teams, report their official `power_index`, `alpha`, and `beta`, and share the pre-filled Browser What-If Sandbox URL:
     `https://goalprior.com/#tab=sandbox&home={HOME_ID}&away={AWAY_ID}&src=gemini_cli`
4. **Rankings**: Call `get_power_rankings` (`category`: `club`, `national`, or `youth`) for global, country, or competition leaderboards.
