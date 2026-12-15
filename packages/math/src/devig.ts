/**
 * Pure, stateless probability normalization and Hyun Song Shin (1993) solver for
 * multi-outcome pricing vectors and prediction-market orderbooks.
 *
 * Implements five academic normalization methods:
 * - **Shin (1993)** (*Economic Journal*, 103(420), 1141-1159): solves endogenous informed-flow share `z`
 * - **Power-law** (`p_i = q_i^k`): logarithmic power exponent bisection
 * - **Log-Geometric Consensus**: geometric mean of Multiplicative, Power, and Shin (1993)
 * - **Multiplicative**: proportional scaling (`p_i = q_i / sum(q)`)
 * - **Additive**: equal overround deduction (`p_i = q_i - (sum(q) - 1) / K`)
 *
 * Accepts either decimal multipliers (`> 1.0`, e.g. `[2.05, 3.45, 3.75]`) or raw prediction-market
 * YES contract prices in `(0, 1)` (e.g. `[0.51, 0.27, 0.26]`).
 *
 * Interactive browser solver & mathematical reference:
 * - {@link https://goalprior.com/shin-calculator | GoalPrior Stateless Shin (1993) & Implied-λ Calculator}
 * - {@link https://goalprior.com/methodology | GoalPrior Mathematical Whitepaper & 93,577-Match Blind Benchmark}
 *
 * @example
 * ```ts
 * import { shinDevig, klDivergence } from "@goalprior/math/devig";
 *
 * // Normalize 3-way Polymarket / Kalshi YES ask prices with 4.0% spread overround
 * const res = shinDevig([0.51, 0.27, 0.26]);
 * console.log(res.shin_z, res.methods.shin.probs_pct);
 *
 * // KL-divergence (in nats) between independent historical prior and normalized market
 * const kl = klDivergence([0.495, 0.255, 0.250], res.methods.shin.probs);
 * ```
 *
 * @module
 */

/**
 * Input domain selector for raw mutually exclusive outcome quotes.
 * - `"auto"`: automatically detects `"decimal"` when all values are `> 1.0` or `"probability"` when all values are in `(0, 1)`
 * - `"decimal"`: inverse probability multipliers strictly greater than `1.0` (`q_i = 1 / x_i`)
 * - `"probability"`: raw implied probabilities or prediction-market YES contract prices in `(0, 1)`
 */
export type NormalizationInputKind = "auto" | "decimal" | "probability";

/**
 * Resolved input representation after automatic or explicit domain validation.
 */
export type ResolvedInputKind = "decimal" | "probability";

/**
 * Identifier of each of the five academic probability normalization methods.
 */
export type DevigMethodName =
	| "shin"
	| "power"
	| "consensus"
	| "multiplicative"
	| "additive";

/**
 * Normalized probability vector and zero-margin inverse fair ratios (`1 / P`) for a single method.
 */
export interface NormalizedMethodVector {
	/** Normalized probabilities in `(0, 1)` summing to `1.0` (rounded to 6 decimals). */
	probs: number[];
	/** Normalized percentage probabilities summing to `100.0` (rounded to 3 decimals). */
	probs_pct: number[];
	/** Zero-margin inverse fair ratios `1 / p_i` (rounded to 4 decimals). */
	fair_odds: number[];
}

/**
 * Result of solving Hyun Song Shin's (1993) asymmetric-information normalization model.
 */
export interface ShinWithZResult {
	/** Normalized probabilities in `(0, 1)` summing strictly to `1.0`. */
	probs: number[];
	/** Endogenous informed-flow parameter `z` in `[0, 1)` (`0` when overround `<= 0` or `K = 2`). */
	z: number;
}

/**
 * Parsed raw unnormalized implied probabilities alongside the resolved input domain.
 */
export interface ParsedImpliedProbs {
	/** Raw unnormalized implied probabilities `q_i` (`sum(q)` equals `1 + overround`). */
	probs: number[];
	/** Resolved representation (`"decimal"` or `"probability"`). */
	kind: ResolvedInputKind;
}

/**
 * Full five-method normalization diagnostic output returned by {@link shinDevig} and {@link devigAllMethods}.
 */
export interface ShinDevigResult {
	/** Resolved domain of `input_values` (`"decimal"` or `"probability"`). */
	input_kind: ResolvedInputKind;
	/** Original numeric values supplied by the caller (rounded to 6 decimals). */
	input_values: number[];
	/** Equivalent decimal multipliers `1 / q_i` (rounded to 4 decimals). */
	input_odds: number[];
	/** Raw unnormalized implied probabilities `q_i` (rounded to 6 decimals). */
	implied_probs: number[];
	/** Raw unnormalized implied percentage probabilities `100 * q_i` (rounded to 3 decimals). */
	implied_probs_pct: number[];
	/** Total excess probability margin `(sum(q) - 1) * 100` in percentage points. */
	overround_pct: number;
	/** Implied payout ratio `(1 / sum(q)) * 100` in percent. */
	payout_pct: number;
	/** Estimated Shin (1993) asymmetric-information parameter `z` (rounded to 5 decimals). */
	shin_z: number;
	/** Normalized vectors keyed by method (`shin`, `power`, `consensus`, `multiplicative`, `additive`). */
	methods: Record<DevigMethodName, NormalizedMethodVector>;
}

/**
 * Round a floating-point number to a fixed number of decimal places.
 *
 * @param value - Input finite number.
 * @param digits - Non-negative number of decimal digits to retain.
 * @returns Rounded number.
 */
export function roundN(value: number, digits: number): number {
	const m = 10 ** digits;
	return Math.round(value * m) / m;
}

function sumArray(arr: readonly number[]): number {
	let s = 0;
	for (let i = 0; i < arr.length; i++) {
		s += arr[i];
	}
	return s;
}

function bisect(
	fn: (x: number) => number,
	lo: number,
	hi: number,
	tol: number = 1e-12,
	maxIter: number = 96,
): number {
	let a = lo;
	let b = hi;
	let fa = fn(a);
	const fb = fn(b);
	if (fa * fb > 0) {
		throw new Error("Root is not bracketed in bisection interval.");
	}
	for (let i = 0; i < maxIter; i++) {
		const mid = 0.5 * (a + b);
		const fm = fn(mid);
		if (Math.abs(fm) < tol || 0.5 * (b - a) < tol) {
			return mid;
		}
		if (fa * fm <= 0) {
			b = mid;
		} else {
			a = mid;
			fa = fm;
		}
	}
	return 0.5 * (a + b);
}

/**
 * Convert an array of decimal multipliers (`> 1.0`) into raw unnormalized implied probabilities `q_i = 1 / x_i`.
 *
 * @param decimalOdds - Array of at least 2 decimal multipliers strictly greater than `1.0`.
 * @returns Array of raw implied probabilities `1 / x_i`.
 */
export function impliedProbs(decimalOdds: readonly number[]): number[] {
	if (!Array.isArray(decimalOdds) || decimalOdds.length < 2) {
		throw new Error("At least 2 mutually exclusive decimal multipliers (> 1.0) are required.");
	}
	const q: number[] = [];
	for (const x of decimalOdds) {
		const v = Number(x);
		if (!Number.isFinite(v) || v <= 1.0) {
			throw new Error(`Decimal multipliers must be finite numbers strictly > 1.0; got ${String(x)}.`);
		}
		q.push(1.0 / v);
	}
	return q;
}

/**
 * Parse either decimal multipliers (`> 1.0`) or prediction-market contract prices in `(0, 1)`
 * into raw unnormalized implied probabilities `q_i`.
 *
 * @param values - At least 2 mutually exclusive positive outcome values.
 * @param inputKind - Domain hint (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Parsed raw probabilities and resolved domain kind.
 */
export function parseImpliedProbs(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): ParsedImpliedProbs {
	if (!Array.isArray(values) || values.length < 2) {
		throw new Error("At least 2 mutually exclusive outcome values are required.");
	}
	const vals = values.map((x) => Number(x));
	for (const v of vals) {
		if (!Number.isFinite(v) || v <= 0.0) {
			throw new Error(`All outcome values must be finite positive numbers; got ${JSON.stringify(values)}.`);
		}
	}

	let resolved: ResolvedInputKind;
	if (inputKind === "auto") {
		if (vals.every((x) => x > 1.0)) {
			resolved = "decimal";
		} else if (vals.every((x) => x > 0.0 && x < 1.0)) {
			resolved = "probability";
		} else {
			throw new Error(
				"Ambiguous input values: pass all decimal multipliers > 1.0 (e.g. [2.05, 3.45, 3.75]) or all raw contract prices in (0, 1) (e.g. [0.51, 0.27, 0.26]), or specify inputKind explicitly.",
			);
		}
	} else if (inputKind === "decimal") {
		resolved = "decimal";
	} else if (inputKind === "probability") {
		resolved = "probability";
	} else {
		throw new Error(`Unsupported inputKind: ${String(inputKind)}.`);
	}

	if (resolved === "decimal") {
		if (vals.some((x) => x <= 1.0)) {
			throw new Error(`Decimal multipliers must be strictly > 1.0; got ${JSON.stringify(vals)}.`);
		}
		return { probs: vals.map((x) => 1.0 / x), kind: "decimal" };
	}

	if (vals.some((x) => x >= 1.0)) {
		throw new Error(`Raw contract prices / probabilities must lie strictly in (0, 1); got ${JSON.stringify(vals)}.`);
	}
	return { probs: vals, kind: "probability" };
}

function multiplicativeFromQ(q: readonly number[]): number[] {
	const qs = sumArray(q);
	return q.map((v) => v / qs);
}

function additiveFromQ(q: readonly number[]): number[] {
	const qs = sumArray(q);
	const adj = (qs - 1.0) / q.length;
	const p = q.map((v) => Math.max(1e-6, v - adj));
	const ps = sumArray(p);
	return p.map((v) => v / ps);
}

function powerFromQ(q: readonly number[]): number[] {
	const qs = sumArray(q);
	if (Math.abs(qs - 1.0) < 1e-9) {
		return q.map((v) => v / qs);
	}
	const f = (k: number): number => sumArray(q.map((v) => v ** k)) - 1.0;
	const kStar = qs < 1.0 ? bisect(f, 1e-6, 1.0) : bisect(f, 1.0, 60.0);
	const p = q.map((v) => v ** kStar);
	const ps = sumArray(p);
	return p.map((v) => v / ps);
}

function shinProbsAt(z: number, r: readonly number[]): number[] {
	const oma = 1.0 - z;
	const denom = 2.0 * oma;
	return r.map((ri) => (Math.sqrt(Math.max(0.0, z * z + 4.0 * oma * ri)) - z) / denom);
}

function shinFromQ(q: readonly number[]): ShinWithZResult {
	const qs = sumArray(q);
	if (q.length === 2) {
		const p = q.map((v) => Math.max(1e-6, v - 0.5 * (qs - 1.0)));
		const ps = sumArray(p);
		return { probs: p.map((v) => v / ps), z: 0.0 };
	}
	if (qs <= 1.0 + 1e-9) {
		return { probs: q.map((v) => v / qs), z: 0.0 };
	}
	const r = q.map((v) => (v * v) / qs);
	try {
		const z = bisect((x: number): number => sumArray(shinProbsAt(x, r)) - 1.0, 1e-9, 1.0 - 1e-9);
		const p = shinProbsAt(z, r);
		const ps = sumArray(p);
		return { probs: p.map((v) => v / ps), z: Math.max(0.0, z) };
	} catch {
		return { probs: powerFromQ(q), z: 0.0 };
	}
}

function consensusFromQ(q: readonly number[], precomputedShin?: readonly number[]): number[] {
	const pm = multiplicativeFromQ(q);
	const pp = powerFromQ(q);
	const ps = precomputedShin ?? shinFromQ(q).probs;
	const g = pm.map((_, i) =>
		Math.exp(
			(Math.log(Math.max(1e-12, pm[i])) +
				Math.log(Math.max(1e-12, pp[i])) +
				Math.log(Math.max(1e-12, ps[i]))) /
				3.0,
		),
	);
	const gs = sumArray(g);
	return g.map((v) => v / gs);
}

/**
 * Proportional (multiplicative) probability normalization `p_i = q_i / sum(q)`.
 *
 * @param values - Decimal multipliers (`> 1.0`) or contract prices in `(0, 1)`.
 * @param inputKind - Input domain (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Normalized probabilities summing to `1.0`.
 */
export function multiplicativeDevig(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): number[] {
	const { probs } = parseImpliedProbs(values, inputKind);
	return multiplicativeFromQ(probs);
}

/**
 * Proportional normalization alias strictly expecting decimal multipliers (`> 1.0`).
 *
 * @param decimalOdds - Decimal multipliers strictly greater than `1.0`.
 * @returns Normalized probabilities summing to `1.0`.
 */
export function multiplicative(decimalOdds: readonly number[]): number[] {
	return multiplicativeFromQ(impliedProbs(decimalOdds));
}

/**
 * Equal-deduction (additive) probability normalization `p_i = q_i - (sum(q) - 1) / K`.
 *
 * @param values - Decimal multipliers (`> 1.0`) or contract prices in `(0, 1)`.
 * @param inputKind - Input domain (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Normalized probabilities summing to `1.0`.
 */
export function additiveDevig(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): number[] {
	const { probs } = parseImpliedProbs(values, inputKind);
	return additiveFromQ(probs);
}

/**
 * Equal-deduction normalization alias strictly expecting decimal multipliers (`> 1.0`).
 *
 * @param decimalOdds - Decimal multipliers strictly greater than `1.0`.
 * @returns Normalized probabilities summing to `1.0`.
 */
export function additive(decimalOdds: readonly number[]): number[] {
	return additiveFromQ(impliedProbs(decimalOdds));
}

/**
 * Power-law probability normalization solving `sum(q_i^k) = 1` via bisection.
 *
 * @param values - Decimal multipliers (`> 1.0`) or contract prices in `(0, 1)`.
 * @param inputKind - Input domain (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Normalized probabilities summing to `1.0`.
 */
export function powerDevig(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): number[] {
	const { probs } = parseImpliedProbs(values, inputKind);
	return powerFromQ(probs);
}

/**
 * Power-law normalization alias strictly expecting decimal multipliers (`> 1.0`).
 *
 * @param decimalOdds - Decimal multipliers strictly greater than `1.0`.
 * @returns Normalized probabilities summing to `1.0`.
 */
export function power(decimalOdds: readonly number[]): number[] {
	return powerFromQ(impliedProbs(decimalOdds));
}

/**
 * Solve Hyun Song Shin's (1993) asymmetric-information probability normalization and `z` parameter.
 *
 * @see https://goalprior.com/shin-calculator
 * @param values - Decimal multipliers (`> 1.0`) or prediction-market YES prices in `(0, 1)`.
 * @param inputKind - Input domain (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Normalized probabilities and informed-flow parameter `z`.
 */
export function shinWithZ(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): ShinWithZResult {
	const { probs } = parseImpliedProbs(values, inputKind);
	return shinFromQ(probs);
}

/**
 * Log-geometric consensus normalization combining Multiplicative, Power-law, and Shin (1993).
 *
 * @param values - Decimal multipliers (`> 1.0`) or contract prices in `(0, 1)`.
 * @param inputKind - Input domain (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Normalized consensus probabilities summing to `1.0`.
 */
export function consensusDevig(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): number[] {
	const { probs } = parseImpliedProbs(values, inputKind);
	return consensusFromQ(probs);
}

/**
 * Log-geometric consensus normalization alias strictly expecting decimal multipliers (`> 1.0`).
 *
 * @param decimalOdds - Decimal multipliers strictly greater than `1.0`.
 * @returns Normalized consensus probabilities summing to `1.0`.
 */
export function consensus(decimalOdds: readonly number[]): number[] {
	return consensusFromQ(impliedProbs(decimalOdds));
}

/**
 * Compute all five academic normalization methods (`shin`, `power`, `consensus`, `multiplicative`, `additive`),
 * overround %, payout %, and Shin's `z` parameter in one call.
 *
 * Automatically accepts either decimal multipliers (`> 1.0`, e.g. `[2.05, 3.45, 3.75]`) or
 * prediction-market YES contract prices in `(0, 1)` (e.g. `[0.51, 0.27, 0.26]`).
 *
 * @see https://goalprior.com/shin-calculator
 * @param values - Mutually exclusive outcome multipliers or raw contract prices.
 * @param inputKind - Domain hint (`"auto"`, `"decimal"`, or `"probability"`).
 * @returns Complete five-method normalization report.
 */
export function shinDevig(
	values: readonly number[],
	inputKind: NormalizationInputKind = "auto",
): ShinDevigResult {
	const rawList = values.map((x) => Number(x));
	const { probs: rawQ, kind: resolvedKind } = parseImpliedProbs(rawList, inputKind);
	const qSum = sumArray(rawQ);
	const ovr = qSum - 1.0;
	const pay = 1.0 / qSum;
	const { probs: pShin, z: zVal } = shinFromQ(rawQ);

	const methodVectors: Record<DevigMethodName, number[]> = {
		shin: pShin,
		power: powerFromQ(rawQ),
		consensus: consensusFromQ(rawQ, pShin),
		multiplicative: multiplicativeFromQ(rawQ),
		additive: additiveFromQ(rawQ),
	};

	const methods = {} as Record<DevigMethodName, NormalizedMethodVector>;
	const names: readonly DevigMethodName[] = [
		"shin",
		"power",
		"consensus",
		"multiplicative",
		"additive",
	];
	for (const name of names) {
		const p = methodVectors[name];
		methods[name] = {
			probs: p.map((x) => roundN(x, 6)),
			probs_pct: p.map((x) => roundN(x * 100.0, 3)),
			fair_odds: p.map((x) => roundN(1.0 / Math.max(x, 1e-9), 4)),
		};
	}

	const inputOdds =
		resolvedKind === "decimal"
			? rawList.map((x) => roundN(x, 4))
			: rawQ.map((x) => roundN(1.0 / Math.max(x, 1e-9), 4));

	return {
		input_kind: resolvedKind,
		input_values: rawList.map((x) => roundN(x, 6)),
		input_odds: inputOdds,
		implied_probs: rawQ.map((x) => roundN(x, 6)),
		implied_probs_pct: rawQ.map((x) => roundN(x * 100.0, 3)),
		overround_pct: roundN(ovr * 100.0, 3),
		payout_pct: roundN(pay * 100.0, 3),
		shin_z: roundN(zVal, 5),
		methods,
	};
}

/**
 * Five-method normalization wrapper strictly validating decimal multipliers (`> 1.0`).
 *
 * @see https://goalprior.com/shin-calculator
 * @param decimalOdds - Decimal multipliers strictly greater than `1.0`.
 * @returns Complete five-method normalization report.
 */
export function devigAllMethods(decimalOdds: readonly number[]): ShinDevigResult {
	return shinDevig(decimalOdds, "decimal");
}

/**
 * Compute Kullback-Leibler divergence `D_KL(P_prior || P_reference)` in nats.
 *
 * Useful for quantifying information divergence between GoalPrior's independent 31-year
 * historical score prior and Shin-normalized prediction-market probabilities.
 *
 * @param priorProbs - Target or historical prior probability vector `P`.
 * @param referenceProbs - Reference or normalized market probability vector `Q`.
 * @returns Non-negative KL divergence in natural log units (nats).
 */
export function klDivergence(
	priorProbs: readonly number[],
	referenceProbs: readonly number[],
): number {
	if (priorProbs.length === 0 || priorProbs.length !== referenceProbs.length) {
		throw new Error("Probability vectors must be non-empty and have equal length.");
	}
	let total = 0.0;
	for (let i = 0; i < priorProbs.length; i++) {
		const p = Number(priorProbs[i]);
		const q = Number(referenceProbs[i]);
		total += p * Math.log(Math.max(p, 1e-12) / Math.max(q, 1e-12));
	}
	return total;
}
