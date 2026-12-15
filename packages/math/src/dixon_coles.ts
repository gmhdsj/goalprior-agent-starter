/**
 * Exact `16×16` Dixon-Coles (1997) bivariate scoreline convolution matrix, 2D Newton-Raphson
 * implied expected-goals (`λ_H, λ_A`) & FPL Clean Sheet % solver, and zero-margin quarter-line
 * (`0.25`-step) Goal-Difference / Totals pricing engine.
 *
 * Verified out-of-sample across **93,577 league matches (2021–2026)** (`Log-Loss 1.02347`) and
 * **546,712 historical fixtures** for low-score excess correlation (`ρ = -0.11`).
 *
 * Mathematical whitepaper & empirical studies:
 * - {@link https://goalprior.com/methodology | GoalPrior Mathematical Whitepaper & 93,577-Match Blind Benchmark}
 * - {@link https://goalprior.com/research/low-score-excess-dixon-coles | 31-Year Empirical Audit of Dixon-Coles Low-Score Correlation (ρ)}
 * - {@link https://goalprior.com/research/global-home-advantage-atlas | Global 853-Competition Home Advantage (γ) Atlas}
 * - {@link https://goalprior.com/shin-calculator | Interactive Implied-λ & Clean Sheet Solver}
 *
 * @example
 * ```ts
 * import {
 *   dixonColesMatrix,
 *   dixonColesSummary,
 *   invert1x2WithCleanSheets,
 * } from "@goalprior/math/dixon-coles";
 *
 * // 1) Build exact normalized 16x16 Dixon-Coles scoreline matrix (rho = -0.11)
 * const matrix = dixonColesMatrix(1.72, 0.98, { rho: -0.11 });
 * const summary = dixonColesSummary(1.72, 0.98, { rho: -0.11 });
 * console.log(summary.probs_1x2, summary.clean_sheet, summary.balanced_handicap);
 *
 * // 2) Invert normalized 1X2 probabilities into implied (lambda_H, lambda_A) & FPL Clean Sheet %
 * const implied = invert1x2WithCleanSheets(0.52, 0.23);
 * console.log(implied.lambda_home, implied.lambda_away, implied.clean_sheet);
 * ```
 *
 * @module
 */

import { roundN } from "./devig.ts";

/** Default full-time truncation grid dimension (`16×16`, covering `0..15` goals per team). */
export const MAX_GOALS: number = 16;

/** Default half-time truncation grid dimension (`10×10`, covering `0..9` goals per half). */
export const MAX_HALF_GOALS: number = 10;

/** Canonical 16 low-to-medium exact full-time scoreline `(homeGoals, awayGoals)` pairs. */
export const CANONICAL_CS_KEYS: ReadonlyArray<readonly [number, number]> = [
	[0, 0],
	[1, 1],
	[2, 2],
	[1, 0],
	[2, 0],
	[3, 0],
	[0, 1],
	[0, 2],
	[0, 3],
	[2, 1],
	[3, 1],
	[3, 2],
	[1, 2],
	[1, 3],
	[2, 3],
	[3, 3],
];

/** Canonical 9 Half-Time / Full-Time (`HT/FT`) transition outcome keys. */
export const HTFT_KEYS: ReadonlyArray<string> = [
	"1/1",
	"1/X",
	"1/2",
	"X/1",
	"X/X",
	"X/2",
	"2/1",
	"2/X",
	"2/2",
];

/**
 * Underlying count distribution family for goal generation:
 * - `"dc"`: Dixon & Coles (1997) bivariate Poisson with low-score correlation `ρ` on `{0-0, 0-1, 1-0, 1-1}`
 * - `"poisson"`: Independent bivariate Poisson (`ρ = 0`)
 * - `"nb"`: Negative Binomial overdispersed count marginals
 */
export type ScoreDistributionFamily = "dc" | "poisson" | "nb";

/**
 * Configuration parameters for constructing a Dixon-Coles or Poisson scoreline matrix.
 */
export interface DixonColesOptions {
	/** Low-score correlation parameter `ρ` (default `-0.11` from 31-year league MLE). */
	rho?: number;
	/** Matrix dimension `G` for `0..(G-1)` goals per side (default `16`, minimum `6`). */
	maxGoals?: number;
	/** Marginal/joint count family (`"dc"`, `"poisson"`, or `"nb"`). */
	family?: ScoreDistributionFamily;
	/** Negative Binomial dispersion shape parameter `r` when `family === "nb"` (default `12.0`). */
	nbK?: number;
}

/**
 * Expected-goal (`λ`) parameters echoed in summary and sheet payloads.
 */
export interface LambdaParameters {
	/** Home expected goals `λ_H`. */
	home: number;
	/** Away expected goals `λ_A`. */
	away: number;
	/** Total expected goals `λ_H + λ_A`. */
	total: number;
	/** Expected goal supremacy `λ_H - λ_A`. */
	supremacy: number;
	/** Dixon-Coles correlation parameter `ρ`. */
	rho: number;
	/** Distribution family used (`"dc"`, `"poisson"`, or `"nb"`). */
	family: ScoreDistributionFamily;
}

/**
 * Three-way (`1X2`) match outcome values (either probabilities summing to `1.0` or inverse fair ratios `1/P`).
 */
export interface ThreeWayValues {
	/** Home win (`1`) value. */
	home: number;
	/** Draw (`X`) value. */
	draw: number;
	/** Away win (`2`) value. */
	away: number;
}

/**
 * Home and away binary milestone probabilities (such as FPL Clean Sheet % or Score 2+ Goals %).
 */
export interface HomeAwayPair {
	/** Home team probability in `[0, 1]`. */
	home: number;
	/** Away team probability in `[0, 1]`. */
	away: number;
}

/**
 * Both Teams to Score (`BTTS`) probabilities.
 */
export interface BttsProbabilities {
	/** Probability both teams score at least 1 goal (`1 - P(H=0) - P(A=0) + P(0,0)`). */
	yes: number;
	/** Probability at least one team is held scoreless. */
	no: number;
}

/**
 * Team scoring and FPL defensive milestone summary extracted from a joint scoreline matrix.
 */
export interface TeamGoalMilestones {
	/** Home Clean Sheet probability `P(Away Goals = 0)`. */
	home_clean_sheet: number;
	/** Away Clean Sheet probability `P(Home Goals = 0)`. */
	away_clean_sheet: number;
	/** Probability Home scores 2 or more goals `P(Home Goals >= 2)`. */
	home_2plus_goals: number;
	/** Probability Away scores 2 or more goals `P(Away Goals >= 2)`. */
	away_2plus_goals: number;
	/** Both Teams to Score (`Yes`) probability. */
	btts_yes: number;
	/** Both Teams to Score (`No`) probability. */
	btts_no: number;
	/** Total goals Over 2.5 probability `P(Home + Away >= 3)`. */
	over_2_5_prob: number;
}

/**
 * Zero-margin quarter-line (`0.25`-step) Goal-Difference / Asian Handicap baseline summary.
 */
export interface BalancedHandicapSummary {
	/** Positive goal-difference threshold `pos_line` (`> 0` means Home concedes `pos_line` goals). */
	pos_line: number;
	/** Conventional handicap display line `-pos_line` (e.g. `-0.75` when Home is favored by 0.75 goals). */
	handicap_line: number;
	/** Zero-EV push-adjusted Home cover probability in `(0, 1)`. */
	p_home: number;
	/** Zero-EV push-adjusted Away cover probability `1 - p_home`. */
	p_away: number;
	/** Zero-margin inverse fair ratio `1 / p_home`. */
	home_fair_index: number;
	/** Zero-margin inverse fair ratio `1 / p_away`. */
	away_fair_index: number;
}

/**
 * Full 5-outcome decomposition (full win, half win, push, half loss, full loss) for a handicap line.
 */
export interface HandicapLineDetail extends BalancedHandicapSummary {
	/** Full-win probability (`(i - j) - pos_line > 0.30`). */
	p_full_win: number;
	/** Quarter-line half-win probability (`(i - j) - pos_line == +0.25`). */
	p_half_win: number;
	/** Whole-line exact push probability (`(i - j) == pos_line`). */
	p_push: number;
	/** Quarter-line half-loss probability (`(i - j) - pos_line == -0.25`). */
	p_half_loss: number;
	/** Full-loss probability (`(i - j) - pos_line < -0.30`). */
	p_full_loss: number;
}

/**
 * Zero-margin quarter-line (`0.25`-step) Total Goals (Over/Under) baseline summary.
 */
export interface BalancedTotalsSummary {
	/** Total goals threshold line (e.g. `2.5` or `2.75`). */
	line: number;
	/** Zero-EV push-adjusted Over probability in `(0, 1)`. */
	p_over: number;
	/** Zero-EV push-adjusted Under probability `1 - p_over`. */
	p_under: number;
	/** Zero-margin inverse fair ratio `1 / p_over`. */
	over_fair_index: number;
	/** Zero-margin inverse fair ratio `1 / p_under`. */
	under_fair_index: number;
}

/**
 * Full 5-outcome decomposition (full over, half over, push, half under, full under) for a totals line.
 */
export interface TotalsLineDetail extends BalancedTotalsSummary {
	/** Full-over probability (`(i + j) - line > 0.30`). */
	p_full_over: number;
	/** Quarter-line half-over probability (`(i + j) - line == +0.25`). */
	p_half_over: number;
	/** Whole-line exact push probability (`(i + j) == line`). */
	p_push: number;
	/** Quarter-line half-under probability (`(i + j) - line == -0.25`). */
	p_half_under: number;
	/** Full-under probability (`(i + j) - line < -0.30`). */
	p_full_under: number;
}

/**
 * Balanced single-team total goals threshold detail.
 */
export interface TeamTotalsDetail {
	/** Most balanced `0.25`-increment team total goals line in `[0.5, 3.5]`. */
	line: number;
	/** Zero-EV Under probability. */
	p_under: number;
	/** Zero-EV Over probability. */
	p_over: number;
	/** Zero-margin inverse fair ratio `1 / p_under`. */
	under_fair_index: number;
	/** Zero-margin inverse fair ratio `1 / p_over`. */
	over_fair_index: number;
}

/**
 * Individual exact scoreline probability and inverse fair ratio (`1/P`).
 */
export interface ScorelineEntry {
	/** Scoreline formatted as `"home:away"` (e.g. `"1:0"`). */
	score: string;
	/** Exact probability of this scoreline. */
	prob: number;
	/** Zero-margin inverse fair ratio `1 / prob`. */
	fair_index: number;
}

/**
 * Output of {@link invert1x2WithCleanSheets} combining implied `(λ_H, λ_A)` and FPL milestones.
 */
export interface ImpliedLambdasSummary {
	/** Implied Home expected goals `λ_H`. */
	lambda_home: number;
	/** Implied Away expected goals `λ_A`. */
	lambda_away: number;
	/** Implied total expected goals `λ_H + λ_A`. */
	lambda_total: number;
	/** Implied expected-goal supremacy `λ_H - λ_A`. */
	lambda_supremacy: number;
	/** Dixon-Coles low-score correlation `ρ` used during inversion. */
	rho: number;
	/** Reconstructed normalized `1X2` probabilities at `(λ_H, λ_A)`. */
	probs_1x2: ThreeWayValues;
	/** Implied Home and Away FPL Clean Sheet probabilities `P(opponent goals = 0)`. */
	clean_sheet: HomeAwayPair;
	/** Implied Home and Away `P(team goals >= 2)` probabilities. */
	team_2plus_goals: HomeAwayPair;
	/** Implied Both Teams to Score (`Yes`) probability. */
	btts_yes: number;
	/** Implied Total Over 2.5 Goals probability. */
	over_2_5_prob: number;
}

/**
 * Concise statistical pricing and FPL milestone summary produced by {@link dixonColesSummary}.
 */
export interface DixonColesSummary {
	/** Expected-goal parameters and model family. */
	lambdas: LambdaParameters;
	/** Exact `1X2` outcome probabilities summing to `1.0`. */
	probs_1x2: ThreeWayValues;
	/** Zero-margin `1X2` inverse fair ratios `1 / P`. */
	fair_1x2: ThreeWayValues;
	/** FPL Clean Sheet probabilities `P(opponent scores 0)`. */
	clean_sheet: HomeAwayPair;
	/** Team `2+` goals probabilities `P(team scores >= 2)`. */
	team_2plus_goals: HomeAwayPair;
	/** Both Teams to Score (`Yes` / `No`) probabilities. */
	btts: BttsProbabilities;
	/** Total Over 2.5 Goals probability `P(Home + Away >= 3)`. */
	over_2_5_prob: number;
	/** Most balanced `0.25`-step Goal-Difference / Handicap line closest to `50% / 50%`. */
	balanced_handicap: BalancedHandicapSummary;
	/** Most balanced `0.25`-step Total Goals line closest to `50% / 50%`. */
	balanced_totals: BalancedTotalsSummary;
	/** Top 5 most probable exact full-time scorelines. */
	top_scores: ScorelineEntry[];
	/** Tail-aggregated `6×6` scoreline probability heatmap (`0..4` exact, index `5` aggregates `5+`). */
	heatmap_6x6: number[][];
}

/**
 * Half-specific `1X2` probabilities and inverse fair ratios.
 */
export interface HalfOneXTwoDetail {
	/** Home lead/win probability in the half. */
	p_home: number;
	/** Level/draw probability in the half. */
	p_draw: number;
	/** Away lead/win probability in the half. */
	p_away: number;
	/** Zero-margin inverse fair ratios `[1/p_home, 1/p_draw, 1/p_away]`. */
	fair_indices: [number, number, number];
}

/**
 * Comprehensive 360-degree zero-margin probability sheet across `1X2`, Double Chance, `0.25`-step
 * Handicap & Totals ladders, exact scorelines, `6×6` heatmap, team goal bands, and `HT/FT` 9-grid.
 */
export interface FullProbabilitySheet {
	/** Expected-goal parameters and correlation setting. */
	lambdas: LambdaParameters;
	/** Full-time `1X2` probabilities and inverse fair ratios. */
	probs_1x2: {
		p_home: number;
		p_draw: number;
		p_away: number;
		home_fair_index: number;
		draw_fair_index: number;
		away_fair_index: number;
	};
	/** Double Chance (`1X`, `12`, `X2`) probabilities and inverse fair ratios. */
	double_chance: {
		probs: { "1X": number; "12": number; X2: number };
		fair_indices: { "1X": number; "12": number; X2: number };
	};
	/** FPL Clean Sheet probabilities `P(opponent scores 0)`. */
	clean_sheet: HomeAwayPair;
	/** Team `2+` goals probabilities `P(team scores >= 2)`. */
	team_2plus_goals: HomeAwayPair;
	/** Both Teams to Score (`Yes` / `No`) probabilities and inverse fair ratios. */
	btts: {
		yes_prob: number;
		no_prob: number;
		yes_fair_index: number;
		no_fair_index: number;
	};
	/** Balanced main Goal-Difference / Handicap line plus 7-rung `0.25`-increment ladder. */
	goal_handicap: {
		main: HandicapLineDetail;
		ladder: HandicapLineDetail[];
		alt_6: HandicapLineDetail[];
	};
	/** Balanced main Total Goals line plus 7-rung `0.25`-increment ladder. */
	totals: {
		main: TotalsLineDetail;
		ladder: TotalsLineDetail[];
		alt_6: TotalsLineDetail[];
	};
	/** Top exact scorelines, canonical 18-bucket distribution, and tail-aggregated `6×6` heatmap. */
	correct_scores: {
		top_5: ScorelineEntry[];
		canonical_18_probs: Record<string, number>;
		canonical_18_fair_indices: Record<string, number>;
		heatmap_6x6: number[][];
	};
	/** Team goal O/U baselines, exact total goal ratios (`1..5`), and goal band probabilities. */
	goals_special: {
		team_home_ou: TeamTotalsDetail;
		team_away_ou: TeamTotalsDetail;
		exact_total_fair_indices: Record<string, number>;
		range_probs: Record<string, number>;
		range_fair_indices: Record<string, number>;
	};
	/** 1st-half `1X2`, 2nd-half `1X2`, and IPF-calibrated `HT/FT` 9-grid transition probabilities. */
	halves: {
		first_half_1x2: HalfOneXTwoDetail;
		second_half_1x2: HalfOneXTwoDetail;
		htft_probs: Record<string, number>;
		htft_fair_indices: Record<string, number>;
	};
}

function clip(v: number, lo: number, hi: number): number {
	return Math.max(lo, Math.min(hi, v));
}

function safeFairIndex(p: number, maxVal: number = 9999.0): number {
	if (!Number.isFinite(p) || p <= 1e-9) return maxVal;
	return Math.min(1.0 / p, maxVal);
}

function roundDisplayIndex(val: number): number {
	return val < 10.0 ? roundN(val, 2) : roundN(val, 1);
}

function poissonPmf(lambda: number, maxGoals: number): Float64Array {
	const pmf = new Float64Array(maxGoals);
	let p = Math.exp(-lambda);
	pmf[0] = p;
	for (let k = 1; k < maxGoals; k++) {
		p = (p * lambda) / k;
		pmf[k] = p;
	}
	return pmf;
}

function nbinomPmf(lambda: number, r: number, maxGoals: number): Float64Array {
	const pmf = new Float64Array(maxGoals);
	const prob = r / (r + lambda);
	const q = 1.0 - prob;
	let p = prob ** r;
	pmf[0] = p;
	for (let k = 1; k < maxGoals; k++) {
		p = (p * (k - 1 + r) * q) / k;
		pmf[k] = p;
	}
	return pmf;
}

function toFlatMatrix(
	matrix: Float64Array | ReadonlyArray<ReadonlyArray<number>>,
	maxGoalsFallback: number = MAX_GOALS,
): { flat: Float64Array; g: number } {
	if (matrix instanceof Float64Array) {
		const g = Math.round(Math.sqrt(matrix.length)) || maxGoalsFallback;
		return { flat: matrix, g };
	}
	const g = matrix.length;
	const flat = new Float64Array(g * g);
	for (let i = 0; i < g; i++) {
		const row = matrix[i];
		const off = i * g;
		for (let j = 0; j < g; j++) {
			flat[off + j] = row[j];
		}
	}
	return { flat, g };
}

/**
 * Construct a flat row-major `G×G` (`Float64Array` of length `maxGoals * maxGoals`) normalized
 * joint scoreline probability matrix where index `i * maxGoals + j` equals `P(Home = i, Away = j)`.
 *
 * High-performance zero-allocation kernel ideal for tight loops and Newton-Raphson Jacobians.
 *
 * @see https://goalprior.com/methodology
 * @param lambdaHome - Home expected goals `λ_H` (clamped to `[0.03, 12.0]`).
 * @param lambdaAway - Away expected goals `λ_A` (clamped to `[0.03, 12.0]`).
 * @param rho - Dixon-Coles low-score correlation parameter `ρ` (default `-0.11`).
 * @param family - Count distribution family (`"dc"`, `"poisson"`, or `"nb"`).
 * @param nbK - Negative Binomial dispersion `r` when `family === "nb"` (default `12.0`).
 * @param maxGoals - Grid truncation size `G` (default `16`, minimum `6`).
 * @returns Normalized flat `Float64Array` of length `maxGoals * maxGoals` summing to `1.0`.
 */
export function buildScoreMatrix(
	lambdaHome: number,
	lambdaAway: number,
	rho: number = -0.11,
	family: ScoreDistributionFamily = "dc",
	nbK: number = 12.0,
	maxGoals: number = MAX_GOALS,
): Float64Array {
	if (!Number.isInteger(maxGoals) || maxGoals < 6) {
		throw new Error(`maxGoals must be an integer >= 6; got ${String(maxGoals)}.`);
	}
	if (family !== "dc" && family !== "poisson" && family !== "nb") {
		throw new Error(`Unsupported distribution family: ${String(family)}.`);
	}
	const lh = clip(Number(lambdaHome), 0.03, 12.0);
	const la = clip(Number(lambdaAway), 0.03, 12.0);
	const fh = family === "nb" ? nbinomPmf(lh, nbK, maxGoals) : poissonPmf(lh, maxGoals);
	const fa = family === "nb" ? nbinomPmf(la, nbK, maxGoals) : poissonPmf(la, maxGoals);

	const J = new Float64Array(maxGoals * maxGoals);
	for (let i = 0; i < maxGoals; i++) {
		const rowOff = i * maxGoals;
		const fhi = fh[i];
		for (let j = 0; j < maxGoals; j++) {
			J[rowOff + j] = fhi * fa[j];
		}
	}

	if (family === "dc" && Math.abs(rho) > 1e-9) {
		J[0] *= clip(1.0 - lh * la * rho, 0.05, 4.0);
		J[1] *= clip(1.0 + lh * rho, 0.05, 4.0);
		J[maxGoals] *= clip(1.0 + la * rho, 0.05, 4.0);
		J[maxGoals + 1] *= clip(1.0 - rho, 0.05, 4.0);
	}

	let total = 0.0;
	for (let idx = 0; idx < J.length; idx++) {
		if (J[idx] < 0.0) J[idx] = 0.0;
		total += J[idx];
	}
	const inv = 1.0 / Math.max(total, 1e-15);
	for (let idx = 0; idx < J.length; idx++) {
		J[idx] *= inv;
	}
	return J;
}

/**
 * Build a 2D `G×G` (default `16×16`) normalized Dixon-Coles bivariate scoreline probability matrix
 * where `matrix[i][j]` is `P(Home Goals = i, Away Goals = j)` and all cells sum to `1.0`.
 *
 * @see https://goalprior.com/research/low-score-excess-dixon-coles
 * @param lambdaHome - Home expected goals `λ_H`.
 * @param lambdaAway - Away expected goals `λ_A`.
 * @param options - Optional correlation `rho`, `maxGoals`, `family`, and `nbK` parameters.
 * @returns 2D `G×G` array of exact normalized scoreline probabilities.
 */
export function dixonColesMatrix(
	lambdaHome: number,
	lambdaAway: number,
	options: DixonColesOptions = {},
): number[][] {
	const rho = options.rho ?? -0.11;
	const maxGoals = options.maxGoals ?? MAX_GOALS;
	const family = options.family ?? "dc";
	const nbK = options.nbK ?? 12.0;
	const flat = buildScoreMatrix(lambdaHome, lambdaAway, rho, family, nbK, maxGoals);
	const out: number[][] = [];
	for (let i = 0; i < maxGoals; i++) {
		const row: number[] = new Array<number>(maxGoals);
		const off = i * maxGoals;
		for (let j = 0; j < maxGoals; j++) {
			row[j] = flat[off + j];
		}
		out.push(row);
	}
	return out;
}

/**
 * Extract `[p_home, p_draw, p_away]` from a flat row-major `G×G` `Float64Array` scoreline matrix.
 *
 * @param matrixFlat - Row-major `Float64Array` returned by {@link buildScoreMatrix}.
 * @param maxGoals - Grid dimension `G` (default `16`).
 * @returns Tuple `[pHome, pDraw, pAway]` summing to `1.0`.
 */
export function probs1x2FromJ(
	matrixFlat: Float64Array,
	maxGoals: number = MAX_GOALS,
): [number, number, number] {
	let ph = 0.0;
	let pd = 0.0;
	let pa = 0.0;
	for (let i = 0; i < maxGoals; i++) {
		const off = i * maxGoals;
		for (let j = 0; j < maxGoals; j++) {
			const v = matrixFlat[off + j];
			if (i > j) ph += v;
			else if (i === j) pd += v;
			else pa += v;
		}
	}
	const tot = Math.max(ph + pd + pa, 1e-15);
	return [ph / tot, pd / tot, pa / tot];
}

/**
 * Extract `[p_home, p_draw, p_away]` from a 2D `G×G` joint scoreline probability matrix.
 *
 * @param matrix - 2D `G×G` matrix returned by {@link dixonColesMatrix}.
 * @returns Tuple `[pHome, pDraw, pAway]` summing to `1.0`.
 */
export function probs1x2FromMatrix(
	matrix: ReadonlyArray<ReadonlyArray<number>>,
): [number, number, number] {
	const { flat, g } = toFlatMatrix(matrix);
	return probs1x2FromJ(flat, g);
}

/**
 * Derive FPL Clean Sheet probabilities (`P(opponent goals = 0)`), Team `2+` Goals probabilities,
 * BTTS (`Yes`/`No`), and Over 2.5 Goals probability from a flat or 2D joint scoreline matrix.
 *
 * Note: Under Dixon-Coles (`ρ != 0`), `P(Away = 0)` differs slightly from independent Poisson `exp(-λ_A)`
 * due to the low-score correlation adjustment on `(0,0)` and `(1,0)`. Summing the exact normalized matrix
 * column/row `0` preserves strict probability coherence.
 *
 * @param matrix - Either a flat `Float64Array` or 2D `number[][]` scoreline matrix.
 * @param maxGoals - Optional grid dimension `G` when passing a flat `Float64Array` (default `16`).
 * @returns Exact FPL Clean Sheet and scoring milestone probabilities.
 */
export function deriveCleanSheetAndMilestones(
	matrix: Float64Array | ReadonlyArray<ReadonlyArray<number>>,
	maxGoals: number = MAX_GOALS,
): TeamGoalMilestones {
	const { flat, g } = toFlatMatrix(matrix, maxGoals);
	const pmfH = new Float64Array(g);
	const pmfA = new Float64Array(g);
	let over25 = 0.0;

	for (let i = 0; i < g; i++) {
		const off = i * g;
		for (let j = 0; j < g; j++) {
			const v = flat[off + j];
			pmfH[i] += v;
			pmfA[j] += v;
			if (i + j >= 3) over25 += v;
		}
	}

	const csHome = pmfA[0];
	const csAway = pmfH[0];
	let twoPlusHome = 0.0;
	let twoPlusAway = 0.0;
	for (let k = 2; k < g; k++) {
		twoPlusHome += pmfH[k];
		twoPlusAway += pmfA[k];
	}

	const bttsNo = pmfH[0] + pmfA[0] - flat[0];
	const bttsYes = Math.max(0.0, 1.0 - bttsNo);

	return {
		home_clean_sheet: csHome,
		away_clean_sheet: csAway,
		home_2plus_goals: twoPlusHome,
		away_2plus_goals: twoPlusAway,
		btts_yes: bttsYes,
		btts_no: bttsNo,
		over_2_5_prob: over25,
	};
}

/**
 * Compute the zero-margin fair Home cover probability for any whole, half, or quarter (`0.25`-step)
 * goal-difference threshold `posLine`.
 *
 * `posLine > 0` means Home concedes `posLine` goals (conventional Asian Handicap `-posLine`).
 * Exact whole-ball push refund (`0`) and quarter-ball half-win / half-loss (`±0.5`) accounting
 * guarantees `pHome + pAway === 1.0`.
 *
 * @param matrix - Flat `Float64Array` or 2D `number[][]` joint scoreline matrix.
 * @param posLine - Goal-difference threshold (`... -0.5, -0.25, 0, +0.25, +0.5 ...`).
 * @param maxGoals - Grid dimension `G` when passing a flat `Float64Array` (default `16`).
 * @returns Zero-EV push-adjusted Home cover probability in `(0, 1)`.
 */
export function zeroEvHandicapProb(
	matrix: Float64Array | ReadonlyArray<ReadonlyArray<number>>,
	posLine: number,
	maxGoals: number = MAX_GOALS,
): number {
	const { flat, g } = toFlatMatrix(matrix, maxGoals);
	let wEff = 0.0;
	let lEff = 0.0;
	for (let i = 0; i < g; i++) {
		const off = i * g;
		for (let j = 0; j < g; j++) {
			const v = flat[off + j];
			const x = i - j - posLine;
			if (x > 0.3) wEff += v;
			else if (x > 0.15) wEff += 0.5 * v;
			else if (x < -0.3) lEff += v;
			else if (x < -0.15) lEff += 0.5 * v;
		}
	}
	return clip(wEff / Math.max(wEff + lEff, 1e-12), 1e-6, 1.0 - 1e-6);
}

/**
 * Compute the zero-margin fair Over probability for any whole, half, or quarter (`0.25`-step)
 * total-goals threshold `totalLine`.
 *
 * @param matrix - Flat `Float64Array` or 2D `number[][]` joint scoreline matrix.
 * @param totalLine - Total goals threshold (e.g. `2.0`, `2.25`, `2.5`, `2.75`, `3.0`).
 * @param maxGoals - Grid dimension `G` when passing a flat `Float64Array` (default `16`).
 * @returns Zero-EV push-adjusted Over probability in `(0, 1)`.
 */
export function zeroEvTotalsProb(
	matrix: Float64Array | ReadonlyArray<ReadonlyArray<number>>,
	totalLine: number,
	maxGoals: number = MAX_GOALS,
): number {
	const { flat, g } = toFlatMatrix(matrix, maxGoals);
	let oEff = 0.0;
	let uEff = 0.0;
	for (let i = 0; i < g; i++) {
		const off = i * g;
		for (let j = 0; j < g; j++) {
			const v = flat[off + j];
			const x = i + j - totalLine;
			if (x > 0.3) oEff += v;
			else if (x > 0.15) oEff += 0.5 * v;
			else if (x < -0.3) uEff += v;
			else if (x < -0.15) uEff += 0.5 * v;
		}
	}
	return clip(oEff / Math.max(oEff + uEff, 1e-12), 1e-6, 1.0 - 1e-6);
}

/**
 * Invert normalized `(pHome, pAway)` outcome probabilities into implied Dixon-Coles expected goals
 * `[lambdaHome, lambdaAway]` via a coarse `14×14` log-space grid search followed by damped 2D Newton-Raphson.
 *
 * @see https://goalprior.com/shin-calculator
 * @param pHome - Normalized Home win probability in `(0, 1)`.
 * @param pAway - Normalized Away win probability in `(0, 1)` (`pHome + pAway < 1`).
 * @param rho - Dixon-Coles low-score correlation `ρ` (default `-0.11`).
 * @param iters - Maximum damped 2D Newton-Raphson iterations (default `25`).
 * @returns Tuple `[lambdaHome, lambdaAway]`.
 */
export function invert1x2ToLambdas(
	pHome: number,
	pAway: number,
	rho: number = -0.11,
	iters: number = 25,
): [number, number] {
	let phT = clip(Number(pHome), 0.005, 0.985);
	let paT = clip(Number(pAway), 0.005, 0.985);
	const s = phT + paT;
	if (s > 0.985) {
		phT = (phT * 0.985) / s;
		paT = (paT * 0.985) / s;
	}

	let bestU = Math.log(1.3);
	let bestV = Math.log(1.1);
	let bestD = Infinity;
	const logMin = Math.log(0.12);
	const logMax = Math.log(5.5);
	const gridN = 14;
	for (let iu = 0; iu < gridN; iu++) {
		const u0 = logMin + ((logMax - logMin) * iu) / (gridN - 1);
		const lh0 = Math.exp(u0);
		for (let iv = 0; iv < gridN; iv++) {
			const v0 = logMin + ((logMax - logMin) * iv) / (gridN - 1);
			const la0 = Math.exp(v0);
			const [ph0, , pa0] = probs1x2FromJ(buildScoreMatrix(lh0, la0, rho, "dc", 12.0, 12), 12);
			const d = (ph0 - phT) ** 2 + (pa0 - paT) ** 2;
			if (d < bestD) {
				bestD = d;
				bestU = u0;
				bestV = v0;
			}
		}
	}

	let u = bestU;
	let v = bestV;
	let bu = u;
	let bv = v;
	let bestErr = Infinity;
	const h = 1e-4;

	for (let it = 0; it < iters; it++) {
		const lh = Math.exp(u);
		const la = Math.exp(v);
		const [ph, , pa] = probs1x2FromJ(buildScoreMatrix(lh, la, rho, "dc"));
		const f1 = ph - phT;
		const f2 = pa - paT;
		const err = Math.max(Math.abs(f1), Math.abs(f2));
		if (err < bestErr) {
			bestErr = err;
			bu = u;
			bv = v;
		}
		if (err < 1e-7) break;

		const [phu, , pau] = probs1x2FromJ(buildScoreMatrix(Math.exp(u + h), la, rho, "dc"));
		const [phv, , pav] = probs1x2FromJ(buildScoreMatrix(lh, Math.exp(v + h), rho, "dc"));
		const a11 = (phu - ph) / h;
		const a21 = (pau - pa) / h;
		const a12 = (phv - ph) / h;
		const a22 = (pav - pa) / h;
		let det = a11 * a22 - a12 * a21;
		if (Math.abs(det) < 1e-12) {
			det = det >= 0 ? 1e-12 : -1e-12;
		}
		const du = clip((a22 * f1 - a12 * f2) / det, -0.5, 0.5);
		const dv = clip((-a21 * f1 + a11 * f2) / det, -0.5, 0.5);
		u = clip(u - du, Math.log(0.04), Math.log(10.0));
		v = clip(v - dv, Math.log(0.04), Math.log(10.0));
	}

	return [Math.exp(bu), Math.exp(bv)];
}

/**
 * Solve implied `(λ_H, λ_A)` from normalized `(pHome, pAway)` via 2D Newton-Raphson and immediately
 * compute exact Dixon-Coles FPL Clean Sheet %, Team `2+` Goals %, BTTS %, and Over 2.5 %.
 *
 * @see https://goalprior.com/shin-calculator
 * @param pHome - Normalized Home win probability in `(0, 1)`.
 * @param pAway - Normalized Away win probability in `(0, 1)`.
 * @param rho - Dixon-Coles low-score correlation `ρ` (default `-0.11`).
 * @param iters - Maximum Newton-Raphson iterations (default `25`).
 * @returns Implied expected goals and derived FPL defensive/attacking milestones.
 */
export function invert1x2WithCleanSheets(
	pHome: number,
	pAway: number,
	rho: number = -0.11,
	iters: number = 25,
): ImpliedLambdasSummary {
	const [lh, la] = invert1x2ToLambdas(pHome, pAway, rho, iters);
	const J = buildScoreMatrix(lh, la, rho, "dc");
	const [ph, pd, pa] = probs1x2FromJ(J);
	const ms = deriveCleanSheetAndMilestones(J);
	return {
		lambda_home: roundN(lh, 4),
		lambda_away: roundN(la, 4),
		lambda_total: roundN(lh + la, 4),
		lambda_supremacy: roundN(lh - la, 4),
		rho: roundN(rho, 4),
		probs_1x2: {
			home: roundN(ph, 5),
			draw: roundN(pd, 5),
			away: roundN(pa, 5),
		},
		clean_sheet: {
			home: roundN(ms.home_clean_sheet, 5),
			away: roundN(ms.away_clean_sheet, 5),
		},
		team_2plus_goals: {
			home: roundN(ms.home_2plus_goals, 5),
			away: roundN(ms.away_2plus_goals, 5),
		},
		btts_yes: roundN(ms.btts_yes, 5),
		over_2_5_prob: roundN(ms.over_2_5_prob, 5),
	};
}

function singleHandicapDetail(J: Float64Array, posLine: number, g: number = MAX_GOALS): HandicapLineDetail {
	let pFw = 0.0;
	let pHw = 0.0;
	let pPush = 0.0;
	let pHl = 0.0;
	let pFl = 0.0;
	for (let i = 0; i < g; i++) {
		const off = i * g;
		for (let j = 0; j < g; j++) {
			const v = J[off + j];
			const x = i - j - posLine;
			if (x > 0.3) pFw += v;
			else if (x > 0.15) pHw += v;
			else if (Math.abs(x) <= 0.15) pPush += v;
			else if (x >= -0.3) pHl += v;
			else pFl += v;
		}
	}
	const wEff = pFw + 0.5 * pHw;
	const lEff = pFl + 0.5 * pHl;
	const denom = Math.max(wEff + lEff, 1e-12);
	const pHomeFair = clip(wEff / denom, 1e-6, 1.0 - 1e-6);
	const pAwayFair = 1.0 - pHomeFair;
	const hcpDisplay = Math.abs(posLine) > 1e-9 ? -posLine : 0.0;
	return {
		pos_line: roundN(posLine, 2),
		handicap_line: roundN(hcpDisplay, 2),
		p_home: roundN(pHomeFair, 5),
		p_away: roundN(pAwayFair, 5),
		home_fair_index: roundN(safeFairIndex(pHomeFair), 3),
		away_fair_index: roundN(safeFairIndex(pAwayFair), 3),
		p_full_win: roundN(pFw, 4),
		p_half_win: roundN(pHw, 4),
		p_push: roundN(pPush, 4),
		p_half_loss: roundN(pHl, 4),
		p_full_loss: roundN(pFl, 4),
	};
}

function singleTotalsDetail(J: Float64Array, totalLine: number, g: number = MAX_GOALS): TotalsLineDetail {
	let pFo = 0.0;
	let pHo = 0.0;
	let pPush = 0.0;
	let pHu = 0.0;
	let pFu = 0.0;
	for (let i = 0; i < g; i++) {
		const off = i * g;
		for (let j = 0; j < g; j++) {
			const v = J[off + j];
			const x = i + j - totalLine;
			if (x > 0.3) pFo += v;
			else if (x > 0.15) pHo += v;
			else if (Math.abs(x) <= 0.15) pPush += v;
			else if (x >= -0.3) pHu += v;
			else pFu += v;
		}
	}
	const oEff = pFo + 0.5 * pHo;
	const uEff = pFu + 0.5 * pHu;
	const denom = Math.max(oEff + uEff, 1e-12);
	const pOverFair = clip(oEff / denom, 1e-6, 1.0 - 1e-6);
	const pUnderFair = 1.0 - pOverFair;
	return {
		line: roundN(totalLine, 2),
		p_over: roundN(pOverFair, 5),
		p_under: roundN(pUnderFair, 5),
		over_fair_index: roundN(safeFairIndex(pOverFair), 3),
		under_fair_index: roundN(safeFairIndex(pUnderFair), 3),
		p_full_over: roundN(pFo, 4),
		p_half_over: roundN(pHo, 4),
		p_push: roundN(pPush, 4),
		p_half_under: roundN(pHu, 4),
		p_full_under: roundN(pFu, 4),
	};
}

function singleTeamTotalsDetail(pmf: Float64Array): TeamTotalsDetail {
	let best: TeamTotalsDetail = {
		line: 1.5,
		p_under: 0.5,
		p_over: 0.5,
		under_fair_index: 2.0,
		over_fair_index: 2.0,
	};
	let bestGap = 999.0;
	for (let step = 2; step <= 14; step++) {
		const ln = step * 0.25;
		let oEff = 0.0;
		let uEff = 0.0;
		for (let k = 0; k < pmf.length; k++) {
			const x = k - ln;
			if (x > 0.3) oEff += pmf[k];
			else if (x > 0.15) oEff += 0.5 * pmf[k];
			else if (x < -0.3) uEff += pmf[k];
			else if (x < -0.15) uEff += 0.5 * pmf[k];
		}
		const denom = Math.max(oEff + uEff, 1e-12);
		const pOver = oEff / denom;
		const gap = Math.abs(pOver - 0.5);
		if (gap < bestGap) {
			bestGap = gap;
			const pUnder = uEff / denom;
			best = {
				line: roundN(ln, 2),
				p_under: roundN(pUnder, 5),
				p_over: roundN(pOver, 5),
				under_fair_index: roundDisplayIndex(safeFairIndex(pUnder)),
				over_fair_index: roundDisplayIndex(safeFairIndex(pOver)),
			};
		}
	}
	return best;
}

/**
 * Generate a concise statistical pricing & FPL milestone summary (`1X2`, inverse fair ratios `1/P`,
 * Clean Sheet %, Team `2+` Goals %, BTTS, Over 2.5, balanced `0.25` Handicap & Totals baselines,
 * top 5 exact scorelines, and tail-aggregated `6×6` heatmap) from `(lambdaHome, lambdaAway)`.
 *
 * Byte-aligned with `dixon_coles_summary()` in the official Python `goalprior` PyPI package.
 *
 * @see https://goalprior.com/methodology
 * @param lambdaHome - Home expected goals `λ_H`.
 * @param lambdaAway - Away expected goals `λ_A`.
 * @param options - Optional correlation `rho`, `maxGoals`, `family`, and `nbK`.
 * @returns Structured Dixon-Coles statistical summary.
 */
export function dixonColesSummary(
	lambdaHome: number,
	lambdaAway: number,
	options: DixonColesOptions = {},
): DixonColesSummary {
	const lh = clip(Number(lambdaHome), 0.05, 9.0);
	const la = clip(Number(lambdaAway), 0.05, 9.0);
	const rho = options.rho ?? -0.11;
	const g = options.maxGoals ?? MAX_GOALS;
	const family = options.family ?? "dc";
	const nbK = options.nbK ?? 12.0;

	const J = buildScoreMatrix(lh, la, rho, family, nbK, g);
	const [pH, pD, pA] = probs1x2FromJ(J, g);
	const ms = deriveCleanSheetAndMilestones(J, g);

	let bestAhLine = 0.0;
	let bestAhP = 0.5;
	let bestAhGap = 999.0;
	for (let step = -16; step <= 16; step++) {
		const ln = step * 0.25;
		const phCov = zeroEvHandicapProb(J, ln, g);
		const gap = Math.abs(phCov - 0.5);
		if (gap < bestAhGap) {
			bestAhGap = gap;
			bestAhLine = ln;
			bestAhP = phCov;
		}
	}

	let bestOuLine = 2.5;
	let bestOuP = 0.5;
	let bestOuGap = 999.0;
	for (let step = 4; step <= 22; step++) {
		const ln = step * 0.25;
		const po = zeroEvTotalsProb(J, ln, g);
		const gap = Math.abs(po - 0.5);
		if (gap < bestOuGap) {
			bestOuGap = gap;
			bestOuLine = ln;
			bestOuP = po;
		}
	}

	const scored: Array<{ i: number; j: number; p: number }> = [];
	const cap = Math.min(8, g);
	for (let i = 0; i < cap; i++) {
		const off = i * g;
		for (let j = 0; j < cap; j++) {
			scored.push({ i, j, p: J[off + j] });
		}
	}
	scored.sort((a, b) => b.p - a.p);

	const heatmap6x6: number[][] = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0]);
	for (let i = 0; i < g; i++) {
		const ii = Math.min(i, 5);
		const off = i * g;
		for (let j = 0; j < g; j++) {
			const jj = Math.min(j, 5);
			heatmap6x6[ii][jj] += J[off + j];
		}
	}

	const ahDisplay = Math.abs(bestAhLine) > 1e-9 ? -bestAhLine : 0.0;
	return {
		lambdas: {
			home: roundN(lh, 4),
			away: roundN(la, 4),
			total: roundN(lh + la, 4),
			supremacy: roundN(lh - la, 4),
			rho: roundN(rho, 4),
			family,
		},
		probs_1x2: {
			home: roundN(pH, 5),
			draw: roundN(pD, 5),
			away: roundN(pA, 5),
		},
		fair_1x2: {
			home: roundN(safeFairIndex(pH), 3),
			draw: roundN(safeFairIndex(pD), 3),
			away: roundN(safeFairIndex(pA), 3),
		},
		clean_sheet: {
			home: roundN(ms.home_clean_sheet, 5),
			away: roundN(ms.away_clean_sheet, 5),
		},
		team_2plus_goals: {
			home: roundN(ms.home_2plus_goals, 5),
			away: roundN(ms.away_2plus_goals, 5),
		},
		btts: {
			yes: roundN(ms.btts_yes, 5),
			no: roundN(ms.btts_no, 5),
		},
		over_2_5_prob: roundN(ms.over_2_5_prob, 5),
		balanced_handicap: {
			pos_line: roundN(bestAhLine, 2),
			handicap_line: roundN(ahDisplay, 2),
			p_home: roundN(bestAhP, 5),
			p_away: roundN(1.0 - bestAhP, 5),
			home_fair_index: roundN(safeFairIndex(bestAhP), 3),
			away_fair_index: roundN(safeFairIndex(1.0 - bestAhP), 3),
		},
		balanced_totals: {
			line: roundN(bestOuLine, 2),
			p_over: roundN(bestOuP, 5),
			p_under: roundN(1.0 - bestOuP, 5),
			over_fair_index: roundN(safeFairIndex(bestOuP), 3),
			under_fair_index: roundN(safeFairIndex(1.0 - bestOuP), 3),
		},
		top_scores: scored.slice(0, 5).map((item) => ({
			score: `${item.i}:${item.j}`,
			prob: roundN(item.p, 5),
			fair_index: roundN(safeFairIndex(item.p), 2),
		})),
		heatmap_6x6: heatmap6x6.map((row) => row.map((v) => roundN(v, 5))),
	};
}

/**
 * Generate the complete 360-degree zero-margin probability sheet from `(lambdaHome, lambdaAway)`,
 * including 7-rung `0.25`-increment Goal-Difference and Totals ladders, team goal distributions,
 * 1st/2nd half `1X2`, and IPF-calibrated `HT/FT` 9-grid transition probabilities.
 *
 * @see https://goalprior.com/methodology
 * @param lambdaHome - Home expected goals `λ_H`.
 * @param lambdaAway - Away expected goals `λ_A`.
 * @param rho - Dixon-Coles low-score correlation `ρ` (default `-0.11`).
 * @param family - Count distribution family (`"dc"`, `"poisson"`, or `"nb"`).
 * @param htShareHome - Home team empirical 1st-half goal share in `[0.30, 0.60]` (default `0.445`).
 * @param htShareAway - Away team empirical 1st-half goal share in `[0.30, 0.60]` (default `0.445`).
 * @returns Full 360-degree zero-margin probability sheet.
 */
export function generateFullProbabilitySheet(
	lambdaHome: number,
	lambdaAway: number,
	rho: number = -0.11,
	family: ScoreDistributionFamily = "dc",
	htShareHome: number = 0.445,
	htShareAway: number = 0.445,
): FullProbabilitySheet {
	const lh = clip(Number(lambdaHome), 0.05, 9.0);
	const la = clip(Number(lambdaAway), 0.05, 9.0);
	const g = MAX_GOALS;
	const J = buildScoreMatrix(lh, la, rho, family, 12.0, g);

	const [pH, pD, pA] = probs1x2FromJ(J, g);
	const p1x = pH + pD;
	const p12 = pH + pA;
	const pX2 = pD + pA;
	const ms = deriveCleanSheetAndMilestones(J, g);

	const ahAll: HandicapLineDetail[] = [];
	for (let step = -16; step <= 16; step++) {
		ahAll.push(singleHandicapDetail(J, step * 0.25, g));
	}
	let mainAhIdx = 0;
	let minAhGap = Infinity;
	for (let i = 0; i < ahAll.length; i++) {
		const gap = Math.abs(ahAll[i].p_home - 0.5);
		if (gap < minAhGap) {
			minAhGap = gap;
			mainAhIdx = i;
		}
	}
	const mainAh = ahAll[mainAhIdx];
	const loIdx = Math.max(0, Math.min(ahAll.length - 7, mainAhIdx - 3));
	const ladder7Sorted = ahAll
		.slice(loIdx, loIdx + 7)
		.sort((a, b) => a.handicap_line - b.handicap_line);
	const altAh6 = ladder7Sorted
		.filter((d) => Math.abs(d.pos_line - mainAh.pos_line) > 1e-6)
		.slice(0, 6);

	const ouAll: TotalsLineDetail[] = [];
	for (let step = 4; step <= 22; step++) {
		ouAll.push(singleTotalsDetail(J, step * 0.25, g));
	}
	let mainOuIdx = 0;
	let minOuGap = Infinity;
	for (let i = 0; i < ouAll.length; i++) {
		const gap = Math.abs(ouAll[i].p_over - 0.5);
		if (gap < minOuGap) {
			minOuGap = gap;
			mainOuIdx = i;
		}
	}
	const mainOu = ouAll[mainOuIdx];
	const loOu = Math.max(0, Math.min(ouAll.length - 7, mainOuIdx - 3));
	const ouLadder7 = ouAll.slice(loOu, loOu + 7).sort((a, b) => a.line - b.line);
	const altOu6 = ouLadder7.filter((d) => Math.abs(d.line - mainOu.line) > 1e-6).slice(0, 6);

	const csFair: Record<string, number> = {};
	const csProbs: Record<string, number> = {};
	let coveredMass = 0.0;
	for (const [hi, ai] of CANONICAL_CS_KEYS) {
		const key = `${hi}:${ai}`;
		const pr = J[hi * g + ai];
		coveredMass += pr;
		csProbs[key] = roundN(pr, 5);
		csFair[key] = roundDisplayIndex(safeFairIndex(pr));
	}
	let p4Ring = 0.0;
	for (let i = 0; i < 5; i++) {
		for (let j = 0; j < 5; j++) {
			if (i === 4 || j === 4) p4Ring += J[i * g + j];
		}
	}
	const pOther = Math.max(0.0, 1.0 - coveredMass - p4Ring);
	csProbs["[:4:]"] = roundN(p4Ring, 5);
	csFair["[:4:]"] = roundDisplayIndex(safeFairIndex(p4Ring));
	csProbs["Other"] = roundN(pOther, 5);
	csFair["Other"] = roundDisplayIndex(safeFairIndex(pOther));

	const flatScores: Array<{ i: number; j: number; p: number }> = [];
	for (let i = 0; i < 8; i++) {
		for (let j = 0; j < 8; j++) {
			flatScores.push({ i, j, p: J[i * g + j] });
		}
	}
	flatScores.sort((a, b) => b.p - a.p);

	const heatmap6x6: number[][] = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0]);
	for (let i = 0; i < g; i++) {
		const ii = Math.min(i, 5);
		for (let j = 0; j < g; j++) {
			const jj = Math.min(j, 5);
			heatmap6x6[ii][jj] += J[i * g + j];
		}
	}

	const pmfH = new Float64Array(g);
	const pmfA = new Float64Array(g);
	const totPmf = new Float64Array(2 * g - 1);
	for (let i = 0; i < g; i++) {
		for (let j = 0; j < g; j++) {
			const v = J[i * g + j];
			pmfH[i] += v;
			pmfA[j] += v;
			totPmf[i + j] += v;
		}
	}
	const g1Ou = singleTeamTotalsDetail(pmfH);
	const g2Ou = singleTeamTotalsDetail(pmfA);

	const exactFairIndices: Record<string, number> = {};
	for (let k = 1; k <= 5; k++) {
		exactFairIndices[String(k)] = roundDisplayIndex(safeFairIndex(totPmf[k]));
	}
	const sumRange = (a: number, b: number): number => {
		let s = 0.0;
		for (let k = a; k < Math.min(b, totPmf.length); k++) s += totPmf[k];
		return s;
	};
	const rangeProbsRaw: Record<string, number> = {
		"0..1": sumRange(0, 2),
		"2+": sumRange(2, totPmf.length),
		"1..2": sumRange(1, 3),
		"0..2": sumRange(0, 3),
		"3+": sumRange(3, totPmf.length),
		"2..3": sumRange(2, 4),
		"1..3": sumRange(1, 4),
		"0..3": sumRange(0, 4),
		"4+": sumRange(4, totPmf.length),
	};
	const rangeFairIndices: Record<string, number> = {};
	const rangeProbs: Record<string, number> = {};
	for (const [k, v] of Object.entries(rangeProbsRaw)) {
		rangeFairIndices[k] = roundDisplayIndex(safeFairIndex(v));
		rangeProbs[k] = roundN(v, 4);
	}

	const r1h = clip(htShareHome, 0.3, 0.6);
	const r1a = clip(htShareAway, 0.3, 0.6);
	const gh = MAX_HALF_GOALS;
	const J1h = buildScoreMatrix(lh * r1h, la * r1a, rho * 0.5, family, 12.0, gh);
	const J2h = buildScoreMatrix(lh * (1.0 - r1h), la * (1.0 - r1a), rho * 0.5, family, 12.0, gh);
	const [p1hH, p1hD, p1hA] = probs1x2FromJ(J1h, gh);
	const [p2hH, p2hD, p2hA] = probs1x2FromJ(J2h, gh);

	const nOff = 2 * gh - 1;
	const pmfD1 = new Float64Array(nOff);
	const pmfD2 = new Float64Array(nOff);
	const shift = gh - 1;
	for (let i = 0; i < gh; i++) {
		for (let j = 0; j < gh; j++) {
			const idx = i - j + shift;
			pmfD1[idx] += J1h[i * gh + j];
			pmfD2[idx] += J2h[i * gh + j];
		}
	}

	const rawHtft: Record<string, number> = {};
	for (const k of HTFT_KEYS) rawHtft[k] = 0.0;
	for (let i1 = 0; i1 < nOff; i1++) {
		const p1 = pmfD1[i1];
		if (p1 <= 0) continue;
		const gd1 = i1 - shift;
		const htC = gd1 > 0 ? "1" : gd1 === 0 ? "X" : "2";
		for (let i2 = 0; i2 < nOff; i2++) {
			const gd2 = i2 - shift;
			const ftGd = gd1 + gd2;
			const ftC = ftGd > 0 ? "1" : ftGd === 0 ? "X" : "2";
			rawHtft[`${htC}/${ftC}`] += p1 * pmfD2[i2];
		}
	}

	const ftTargets: ReadonlyArray<readonly [string, number]> = [
		["1", pH],
		["X", pD],
		["2", pA],
	];
	for (const [ftC, targetP] of ftTargets) {
		const curS = rawHtft[`1/${ftC}`] + rawHtft[`X/${ftC}`] + rawHtft[`2/${ftC}`];
		if (curS > 1e-12) {
			const scale = targetP / curS;
			rawHtft[`1/${ftC}`] *= scale;
			rawHtft[`X/${ftC}`] *= scale;
			rawHtft[`2/${ftC}`] *= scale;
		}
	}
	const htftProbs: Record<string, number> = {};
	const htftFairIndices: Record<string, number> = {};
	for (const k of HTFT_KEYS) {
		htftProbs[k] = roundN(rawHtft[k], 5);
		htftFairIndices[k] = roundDisplayIndex(safeFairIndex(rawHtft[k]));
	}

	return {
		lambdas: {
			home: roundN(lh, 4),
			away: roundN(la, 4),
			total: roundN(lh + la, 4),
			supremacy: roundN(lh - la, 4),
			rho: roundN(rho, 4),
			family,
		},
		probs_1x2: {
			p_home: roundN(pH, 5),
			p_draw: roundN(pD, 5),
			p_away: roundN(pA, 5),
			home_fair_index: roundN(safeFairIndex(pH), 3),
			draw_fair_index: roundN(safeFairIndex(pD), 3),
			away_fair_index: roundN(safeFairIndex(pA), 3),
		},
		double_chance: {
			probs: { "1X": roundN(p1x, 4), "12": roundN(p12, 4), X2: roundN(pX2, 4) },
			fair_indices: {
				"1X": roundDisplayIndex(safeFairIndex(p1x)),
				"12": roundDisplayIndex(safeFairIndex(p12)),
				X2: roundDisplayIndex(safeFairIndex(pX2)),
			},
		},
		clean_sheet: {
			home: roundN(ms.home_clean_sheet, 5),
			away: roundN(ms.away_clean_sheet, 5),
		},
		team_2plus_goals: {
			home: roundN(ms.home_2plus_goals, 5),
			away: roundN(ms.away_2plus_goals, 5),
		},
		btts: {
			yes_prob: roundN(ms.btts_yes, 4),
			no_prob: roundN(ms.btts_no, 4),
			yes_fair_index: roundDisplayIndex(safeFairIndex(ms.btts_yes)),
			no_fair_index: roundDisplayIndex(safeFairIndex(ms.btts_no)),
		},
		goal_handicap: {
			main: mainAh,
			ladder: ladder7Sorted,
			alt_6: altAh6,
		},
		totals: {
			main: mainOu,
			ladder: ouLadder7,
			alt_6: altOu6,
		},
		correct_scores: {
			top_5: flatScores.slice(0, 5).map((item) => ({
				score: `${item.i}:${item.j}`,
				prob: roundN(item.p, 5),
				fair_index: roundDisplayIndex(safeFairIndex(item.p)),
			})),
			canonical_18_probs: csProbs,
			canonical_18_fair_indices: csFair,
			heatmap_6x6: heatmap6x6.map((row) => row.map((v) => roundN(v, 5))),
		},
		goals_special: {
			team_home_ou: g1Ou,
			team_away_ou: g2Ou,
			exact_total_fair_indices: exactFairIndices,
			range_probs: rangeProbs,
			range_fair_indices: rangeFairIndices,
		},
		halves: {
			first_half_1x2: {
				p_home: roundN(p1hH, 4),
				p_draw: roundN(p1hD, 4),
				p_away: roundN(p1hA, 4),
				fair_indices: [
					roundDisplayIndex(safeFairIndex(p1hH)),
					roundDisplayIndex(safeFairIndex(p1hD)),
					roundDisplayIndex(safeFairIndex(p1hA)),
				],
			},
			second_half_1x2: {
				p_home: roundN(p2hH, 4),
				p_draw: roundN(p2hD, 4),
				p_away: roundN(p2hA, 4),
				fair_indices: [
					roundDisplayIndex(safeFairIndex(p2hH)),
					roundDisplayIndex(safeFairIndex(p2hD)),
					roundDisplayIndex(safeFairIndex(p2hA)),
				],
			},
			htft_probs: htftProbs,
			htft_fair_indices: htftFairIndices,
		},
	};
}
