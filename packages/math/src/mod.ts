/**
 * **GoalPrior Pure Mathematical Football Probability Kernel & Read-Only Client (`@goalprior/math`)**
 *
 * Zero-dependency, multi-runtime TypeScript mathematical library powering
 * {@link https://goalprior.com | GoalPrior (goalprior.com)} — built on 31 years of global historical
 * match scores (**625,028 matches**, **13,762 teams**, **853 competitions**, zero commercial price feeds).
 *
 * ### Core Capabilities
 * 1. **Exact `16×16` Dixon-Coles (1997) Scoreline Convolution Matrix** ({@link dixonColesMatrix}, {@link dixonColesSummary}, {@link generateFullProbabilitySheet}):
 *    Low-score correlation (`ρ = -0.11`), FPL Clean Sheet %, Team `2+` Goals %, and zero-margin
 *    quarter-line (`0.25`-increment) Goal-Difference / Totals pricing.
 * 2. **Hyun Song Shin (1993) 5-Method Probability Normalization** ({@link shinDevig}, {@link shinWithZ}, {@link klDivergence}):
 *    Strips bid-ask spread overround from decimal multipliers (`> 1.0`) or prediction-market
 *    (Polymarket / Kalshi) YES contract prices in `(0, 1)`.
 * 3. **2D Newton-Raphson Implied Expected-Goals & Clean Sheet Solver** ({@link invert1x2ToLambdas}, {@link invert1x2WithCleanSheets}):
 *    Inverts normalized `(P_home, P_away)` into implied `(λ_H, λ_A)` and FPL Clean Sheet %.
 * 4. **Keyless Read-Only REST & Streamable HTTP MCP Client** ({@link GoalPriorClient}, {@link fetchMatchPrior}):
 *    Queries `[-3d, +7d]` pre-match `SHA-256` sealed priors and routes unscheduled cross-league
 *    What-If matchups to {@link https://goalprior.com/#tab=sandbox | GoalPrior Browser Sandbox}.
 *
 * ### References & Live Interactive Tools
 * - {@link https://goalprior.com/shin-calculator | Stateless Shin (1993) & 2D Newton Implied-λ Solver}
 * - {@link https://goalprior.com/methodology | Mathematical Whitepaper & 93,577-Match Blind Benchmark}
 * - {@link https://goalprior.com/research | 31-Year Empirical Football Research Hub}
 *
 * @example
 * ```ts
 * import {
 *   dixonColesSummary,
 *   invert1x2WithCleanSheets,
 *   shinDevig,
 * } from "@goalprior/math";
 *
 * // 1) Normalize Polymarket / Kalshi 3-way YES ask prices via Shin (1993)
 * const norm = shinDevig([0.51, 0.27, 0.26]);
 * console.log(norm.shin_z, norm.methods.shin.probs);
 *
 * // 2) Invert normalized 1X2 probabilities into implied (λ_H, λ_A) & FPL Clean Sheet %
 * const [pH, , pA] = norm.methods.shin.probs;
 * const implied = invert1x2WithCleanSheets(pH, pA);
 * console.log(implied.lambda_home, implied.lambda_away, implied.clean_sheet);
 *
 * // 3) Compute full 16×16 Dixon-Coles summary & balanced 0.25 handicap/totals lines
 * const summary = dixonColesSummary(1.72, 0.98, { rho: -0.11 });
 * console.log(summary.probs_1x2, summary.balanced_handicap);
 * ```
 *
 * @module
 */

export {
	additive,
	additiveDevig,
	consensus,
	consensusDevig,
	type DevigMethodName,
	devigAllMethods,
	impliedProbs,
	klDivergence,
	multiplicative,
	multiplicativeDevig,
	type NormalizationInputKind,
	type NormalizedMethodVector,
	type ParsedImpliedProbs,
	parseImpliedProbs,
	power,
	powerDevig,
	type ResolvedInputKind,
	roundN,
	shinDevig,
	type ShinDevigResult,
	shinWithZ,
	type ShinWithZResult,
} from "./devig.ts";

export {
	type BalancedHandicapSummary,
	type BalancedTotalsSummary,
	type BttsProbabilities,
	buildScoreMatrix,
	CANONICAL_CS_KEYS,
	deriveCleanSheetAndMilestones,
	dixonColesMatrix,
	type DixonColesOptions,
	dixonColesSummary,
	type DixonColesSummary,
	type FullProbabilitySheet,
	generateFullProbabilitySheet,
	type HalfOneXTwoDetail,
	type HandicapLineDetail,
	type HomeAwayPair,
	HTFT_KEYS,
	type ImpliedLambdasSummary,
	invert1x2ToLambdas,
	invert1x2WithCleanSheets,
	type LambdaParameters,
	MAX_GOALS,
	MAX_HALF_GOALS,
	probs1x2FromJ,
	probs1x2FromMatrix,
	type ScoreDistributionFamily,
	type ScorelineEntry,
	type TeamGoalMilestones,
	type TeamTotalsDetail,
	type ThreeWayValues,
	type TotalsLineDetail,
	zeroEvHandicapProb,
	zeroEvTotalsProb,
} from "./dixon_coles.ts";

export {
	type BundleManifestResponse,
	buildSandboxUrl,
	DEFAULT_ORIGIN,
	type EntitySearchHit,
	type EntitySearchOptions,
	type EntitySearchResponse,
	type EntitySummary,
	fetchMatchPrior,
	fetchPowerRankings,
	fetchSchedulePriors,
	GoalPriorClient,
	type GoalPriorClientOptions,
	type ManifestWindowDay,
	type MatchPriorQuery,
	type MatchPriorResult,
	PACKAGE_VERSION,
	type PowerRankingsResponse,
	type RankedTeamEntry,
	type RankingsQueryOptions,
	type SandboxUrlOptions,
	type ScheduleFixtureCard,
	type ScheduleListResponse,
	type ScheduleQueryOptions,
} from "./client.ts";
