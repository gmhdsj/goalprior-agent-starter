/**
 * Zero-dependency universal `fetch` client for GoalPrior's keyless read-only REST API
 * (`https://goalprior.com/api/v1/*`) and Streamable HTTP MCP (`https://goalprior.com/mcp`).
 *
 * Compatible with **Deno**, **Node.js 18+**, **Bun**, **Cloudflare Workers (`workerd`)**, and **Browsers**.
 *
 * Scheduled fixtures in the active `[-3d, +7d]` window return byte-identical pre-match `SHA-256`
 * sealed probabilities. Unscheduled or cross-confederation ("What-If") matchups automatically
 * return a pre-filled browser sandbox URL (`https://goalprior.com/#tab=sandbox&home=...&away=...&src=jsr`)
 * where the `16×16` Dixon-Coles matrix runs locally in the browser.
 *
 * @see https://goalprior.com
 * @see https://goalprior.com/openapi.json
 * @see https://goalprior.com/llms-full.txt
 *
 * @example
 * ```ts
 * import { GoalPriorClient, buildSandboxUrl } from "@goalprior/math/client";
 *
 * const client = new GoalPriorClient();
 * const schedule = await client.listSchedule({ status: "scheduled", limit: 5 });
 *
 * const prior = await client.getMatchPrior({ homeTeam: "Arsenal", awayTeam: "Flamengo" });
 * if (!prior.in_active_schedule) {
 *   console.log("Simulate in browser sandbox:", prior.what_if_sandbox_url);
 * }
 * ```
 *
 * @module
 */

/** Canonical production origin of GoalPrior. */
export const DEFAULT_ORIGIN: string = "https://goalprior.com";

/** Package version sent in `User-Agent` headers on server runtimes. */
export const PACKAGE_VERSION: string = "2.2.0";

/**
 * Options for constructing a pre-filled GoalPrior browser What-If Sandbox deep link.
 */
export interface SandboxUrlOptions {
	/** Optional canonical competition ID (e.g. `308612` for Premier League, `858188` for Champions League). */
	leagueId?: number | null;
	/** Set `true` to neutralize competition home advantage (`γ = 1.000`). */
	neutral?: boolean;
	/** Attribution channel tag appended to the hash URL (default `"jsr"`). */
	src?: string;
	/** Site origin override (default `"https://goalprior.com"`). */
	origin?: string;
}

/**
 * Configuration options for {@link GoalPriorClient}.
 */
export interface GoalPriorClientOptions {
	/** Base origin URL (default `"https://goalprior.com"`). */
	origin?: string;
	/** Attribution tag attached to generated workbench and sandbox URLs (default `"jsr"`). */
	source?: string;
	/** Request timeout in milliseconds using `AbortSignal` (default `15000`). */
	timeoutMs?: number;
	/** Custom `fetch` implementation for testing or custom edge middlewares. */
	fetchImpl?: typeof fetch;
}

/**
 * Query filters for `GET /api/v1/schedule`.
 */
export interface ScheduleQueryOptions {
	/** Calendar date `YYYY-MM-DD` interpreted in `tz`. */
	date?: string;
	/** Timezone for `date` filtering (`"UTC"` or `"UTC+8"`, default `"UTC"`). */
	tz?: "UTC" | "UTC+8";
	/** Optional canonical competition ID filter (e.g. `308612`). */
	leagueId?: number;
	/** Multilingual team or competition keyword (`EN` / `zh-CN` / `zh-HK`). */
	q?: string;
	/** Fixture status filter (`"all"`, `"scheduled"`, or `"finished"`, default `"scheduled"`). */
	status?: "all" | "scheduled" | "finished";
	/** Maximum number of fixtures returned (`1..50`, default `25`). */
	limit?: number;
}

/**
 * Query filters for `GET /api/v1/entities/search`.
 */
export interface EntitySearchOptions {
	/** Filter by entity type (`"all"`, `"team"`, or `"league"`, default `"all"`). */
	type?: "all" | "team" | "league";
	/** Maximum search hits (`1..30`, default `10`). */
	limit?: number;
}

/**
 * Query filters for `GET /api/v1/rankings`.
 */
export interface RankingsQueryOptions {
	/** Ecosystem leaderboard category (`"club"`, `"national"`, or `"youth"`, default `"club"`). */
	category?: "club" | "national" | "youth";
	/** Optional domestic competition ID filter. */
	leagueId?: number;
	/** Optional 3-letter country/federation code (e.g. `"ENG"`, `"ESP"`, `"GER"`, `"BRA"`, `"JPN"`). */
	country?: string;
	/** Ranking sort metric (`"power"`, `"attack"`, or `"defense"`, default `"power"`). */
	sort?: "power" | "attack" | "defense";
	/** Maximum ranked teams returned (`1..50`, default `25`). */
	limit?: number;
}

/**
 * Lookup arguments for {@link GoalPriorClient.getMatchPrior} and {@link fetchMatchPrior}.
 */
export interface MatchPriorQuery {
	/** Scheduled match public ID (`pid`) if known. */
	pid?: number;
	/** Home team name or alias (in English, Simplified Chinese, or Traditional Chinese). */
	homeTeam?: string;
	/** Away team name or alias (in English, Simplified Chinese, or Traditional Chinese). */
	awayTeam?: string;
	/** Display language for team and competition labels (`"en"`, `"zh-CN"`, or `"zh-HK"`, default `"en"`). */
	lang?: "en" | "zh-CN" | "zh-HK";
}

/**
 * Window day metadata entry in `GET /api/v1/manifest`.
 */
export interface ManifestWindowDay {
	/** Calendar date `YYYY-MM-DD`. */
	date: string;
	/** Day offset relative to `anchor_date`. */
	offset_days?: number;
	/** Total fixtures on this date. */
	match_count: number;
	/** Pre-match汇总 `SHA-256` seal for this day. */
	pre_match_seal_sha256?: string;
}

/**
 * Active static bundle manifest returned by `GET /api/v1/manifest`.
 */
export interface BundleManifestResponse {
	/** Schema version identifier. */
	schema_version?: string;
	/** Active bundle anchor date (`YYYY-MM-DD`). */
	anchor_date: string;
	/** Historical IPF rating snapshot reference date (`YYYY-MM-DD`). */
	model_ref_date: string;
	/** Rolling `[-3d, +7d]` window day descriptors. */
	window_days: ManifestWindowDay[];
	/** Cryptographic `SHA-256` bundle and dictionary digests. */
	seals?: Record<string, string>;
	/** Additional manifest metadata fields. */
	[key: string]: unknown;
}

/**
 * Trilingual team or competition summary embedded in schedule cards.
 */
export interface EntitySummary {
	/** Canonical public team or competition ID. */
	id: number;
	/** International standard English name. */
	name_en: string;
	/** Short English display label. */
	short_en?: string;
	/** Standard Simplified Chinese name. */
	name_zh_cn?: string;
	/** Standard Traditional Chinese name. */
	name_zh_hk?: string;
	/** Composite IPF power rating (present on team objects). */
	power_index?: number;
}

/**
 * Schedule fixture probability card returned in `GET /api/v1/schedule`.
 */
export interface ScheduleFixtureCard {
	/** Canonical public match ID. */
	pid: number;
	/** ISO-8601 UTC kickoff timestamp (`null` when date-only). */
	kickoff_utc: string | null;
	/** UTC calendar date `YYYY-MM-DD`. */
	match_date_utc: string;
	/** Match lifecycle status (`"scheduled"` or `"finished"`). */
	status: string;
	/** Competition metadata. */
	league: EntitySummary;
	/** Home team metadata. */
	home: EntitySummary;
	/** Away team metadata. */
	away: EntitySummary;
	/** Expected goals (`λ_H`, `λ_A`). */
	lambdas: { home: number; away: number };
	/** Pre-match `1X2` objective probabilities summing to `1.0`. */
	probs_1x2: { home: number; draw: number; away: number };
	/** Pre-match `SHA-256` cryptographic seal hex digest. */
	seal_sha256: string;
	/** Canonical SSR match diagnostic page URL. */
	match_url: string;
	/** Interactive `6×6` scoreline heatmap workbench URL. */
	workbench_url: string;
	/** Additional card fields (balanced handicap/totals, full-time score if finished). */
	[key: string]: unknown;
}

/**
 * Response payload from `GET /api/v1/schedule`.
 */
export interface ScheduleListResponse {
	/** Active bundle anchor date. */
	anchor_date: string;
	/** Effective timezone used for `date` filtering. */
	timezone: string;
	/** Rolling window start date `YYYY-MM-DD`. */
	window_start: string;
	/** Rolling window end date `YYYY-MM-DD`. */
	window_end: string;
	/** Total fixtures matching filter before `limit`. */
	total_matched: number;
	/** Filtered fixture cards. */
	matches: ScheduleFixtureCard[];
}

/**
 * Matched team or competition record from `GET /api/v1/entities/search`.
 */
export interface EntitySearchHit {
	/** Entity kind (`"team"` or `"league"`). */
	entity_type: "team" | "league";
	/** Canonical public ID. */
	id: number;
	/** International standard English name. */
	name_en: string;
	/** Simplified Chinese name. */
	name_zh_cn?: string;
	/** Traditional Chinese name. */
	name_zh_hk?: string;
	/** Composite IPF power index (teams). */
	power_index?: number | null;
	/** IPF attack multiplier `α` (teams). */
	alpha?: number | null;
	/** IPF defensive factor `β`, lower = stronger defense (teams). */
	beta?: number | null;
	/** Canonical team diagnostic URL (teams). */
	profile_url?: string;
	/** Canonical competition hub URL (leagues). */
	league_url?: string;
	/** Pre-filled What-If Sandbox URL (teams). */
	what_if_sandbox_url?: string;
	/** Additional entity attributes. */
	[key: string]: unknown;
}

/**
 * Response payload from `GET /api/v1/entities/search`.
 */
export interface EntitySearchResponse {
	/** Original search query string. */
	query: string;
	/** Number of matched entities returned. */
	count: number;
	/** Ranked entity search hits. */
	results: EntitySearchHit[];
}

/**
 * Ranked team row in `GET /api/v1/rankings`.
 */
export interface RankedTeamEntry {
	/** Global rank within the selected ecosystem category. */
	rank: number;
	/** Canonical public team ID. */
	team_id: number;
	/** International standard English name. */
	name_en: string;
	/** Simplified Chinese name. */
	name_zh_cn?: string;
	/** 3-letter country/federation code. */
	country_code: string;
	/** Composite IPF power rating. */
	power_index: number;
	/** IPF attack strength `α`. */
	alpha: number;
	/** IPF defensive factor `β` (lower = fewer goals conceded). */
	beta: number;
	/** Canonical team rating profile URL. */
	profile_url: string;
	/** Additional rating diagnostic fields (`n_eff`, `primary_league_id`, etc.). */
	[key: string]: unknown;
}

/**
 * Response payload from `GET /api/v1/rankings`.
 */
export interface PowerRankingsResponse {
	/** Model snapshot reference date `YYYY-MM-DD`. */
	model_ref_date: string;
	/** Selected leaderboard category (`"club"`, `"national"`, or `"youth"`). */
	category: string;
	/** Total ranked teams in this category. */
	total_ranked: number;
	/** Total teams matching country/league filters. */
	filtered_count: number;
	/** Ranked team entries. */
	teams: RankedTeamEntry[];
	/** Category totals summary. */
	counts_by_category?: Record<string, number>;
}

/**
 * Response returned by {@link GoalPriorClient.getMatchPrior} via the `get_match_probabilities` MCP tool.
 */
export interface MatchPriorResult {
	/** `true` if the fixture is scheduled in the active `[-3d, +7d]` window; `false` if routed to the browser What-If Sandbox. */
	in_active_schedule: boolean;
	/** Full scheduled match prior object when `in_active_schedule === true`. */
	match?: Record<string, unknown>;
	/** Resolved canonical Home team metadata when `in_active_schedule === false`. */
	resolved_home_team?: { id: number; name_en?: string; [key: string]: unknown };
	/** Resolved canonical Away team metadata when `in_active_schedule === false`. */
	resolved_away_team?: { id: number; name_en?: string; [key: string]: unknown };
	/** Pre-filled browser What-If Sandbox deep link when `in_active_schedule === false`. */
	what_if_sandbox_url?: string;
	/** Human-readable guidance note. */
	guidance?: string;
	/** Additional MCP tool payload fields. */
	[key: string]: unknown;
}

/**
 * Build a pre-filled GoalPrior browser What-If Matchup Sandbox deep link
 * (`https://goalprior.com/#tab=sandbox&home=...&away=...&src=jsr`).
 *
 * @param homeId - Optional canonical public Home team ID.
 * @param awayId - Optional canonical public Away team ID.
 * @param options - Optional competition ID, neutral venue flag, `src` attribution tag, and site origin.
 * @returns Complete pre-filled What-If Sandbox URL.
 */
export function buildSandboxUrl(
	homeId?: number | null,
	awayId?: number | null,
	options: SandboxUrlOptions = {},
): string {
	const origin = (options.origin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
	const params = new URLSearchParams();
	params.set("tab", "sandbox");
	if (homeId !== undefined && homeId !== null) {
		params.set("home", String(Math.trunc(homeId)));
	}
	if (awayId !== undefined && awayId !== null) {
		params.set("away", String(Math.trunc(awayId)));
	}
	if (options.leagueId !== undefined && options.leagueId !== null) {
		params.set("league", String(Math.trunc(options.leagueId)));
	}
	if (options.neutral) {
		params.set("neutral", "1");
	}
	const src = options.src ?? "jsr";
	if (src) {
		params.set("src", src);
	}
	return `${origin}/#${params.toString()}`;
}

function tagSrcInUrl(url: string, src: string): string {
	if (!url || !src) return url;
	const encoded = encodeURIComponent(src);
	if (url.includes("src=mcp")) {
		return url.replace("src=mcp", `src=${encoded}`);
	}
	if (url.includes("#tab=sandbox") && !url.includes("src=")) {
		return `${url}&src=${encoded}`;
	}
	return url;
}

/**
 * Zero-dependency read-only TypeScript client for GoalPrior's REST API (`/api/v1/*`)
 * and keyless Streamable HTTP MCP (`/mcp`).
 */
export class GoalPriorClient {
	/** Base site origin without trailing slash. */
	public readonly origin: string;
	/** Keyless Streamable HTTP MCP endpoint URL. */
	public readonly mcpUrl: string;
	/** Attribution channel tag applied to deep links. */
	public readonly source: string;
	private readonly timeoutMs: number;
	private readonly fetchFn: typeof fetch;

	/**
	 * Create a new read-only GoalPrior client instance.
	 *
	 * @param options - Optional custom origin, attribution `source`, timeout, or `fetch` implementation.
	 */
	public constructor(options: GoalPriorClientOptions = {}) {
		this.origin = (options.origin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
		this.mcpUrl = `${this.origin}/mcp`;
		this.source = options.source || "jsr";
		this.timeoutMs = options.timeoutMs ?? 15_000;
		this.fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
	}

	private async requestJson<T>(
		url: string,
		init: RequestInit,
	): Promise<T> {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), this.timeoutMs);
		try {
			const res = await this.fetchFn(url, {
				...init,
				signal: controller.signal,
			});
			if (!res.ok) {
				throw new Error(`GoalPrior HTTP ${res.status} from ${url}`);
			}
			return (await res.json()) as T;
		} finally {
			clearTimeout(timer);
		}
	}

	private async getRestJson<T>(
		path: string,
		query?: Record<string, string | number | undefined>,
	): Promise<T> {
		const params = new URLSearchParams();
		if (query) {
			for (const [k, v] of Object.entries(query)) {
				if (v !== undefined && v !== "") {
					params.set(k, String(v));
				}
			}
		}
		const qs = params.toString();
		const url = `${this.origin}${path}${qs ? `?${qs}` : ""}`;
		return await this.requestJson<T>(url, {
			method: "GET",
			headers: {
				accept: "application/json",
				"user-agent": `goalprior-math-ts/${PACKAGE_VERSION}`,
			},
		});
	}

	/**
	 * Fetch active static bundle manifest, `[-3d, +7d]` window dates, and `SHA-256` seals.
	 *
	 * @returns Active bundle manifest payload.
	 */
	public async manifest(): Promise<BundleManifestResponse> {
		return await this.getRestJson<BundleManifestResponse>("/api/v1/manifest");
	}

	/**
	 * List pre-generated fixtures and objective `1X2` / `λ` probabilities in the active `[-3d, +7d]` window.
	 *
	 * @param options - Optional date, timezone, competition ID, multilingual query, status, and limit filters.
	 * @returns Filtered schedule probability cards.
	 */
	public async listSchedule(options: ScheduleQueryOptions = {}): Promise<ScheduleListResponse> {
		const data = await this.getRestJson<ScheduleListResponse>("/api/v1/schedule", {
			date: options.date,
			tz: options.tz ?? "UTC",
			league_id: options.leagueId,
			q: options.q,
			status: options.status ?? "scheduled",
			limit: options.limit ?? 25,
		});
		if (Array.isArray(data.matches)) {
			for (const m of data.matches) {
				if (m && typeof m.workbench_url === "string" && !m.workbench_url.includes("src=")) {
					m.workbench_url = `${m.workbench_url}&src=${encodeURIComponent(this.source)}`;
				}
			}
		}
		return data;
	}

	/**
	 * Fetch full 360-degree Dixon-Coles market sheet and pre-match `SHA-256` seal for a scheduled match ID.
	 *
	 * @param pid - Public match ID (`pid`) within the active `[-3d, +7d]` schedule window.
	 * @returns Full match detail JSON payload.
	 */
	public async getMatch(pid: number): Promise<Record<string, unknown>> {
		return await this.getRestJson<Record<string, unknown>>(
			`/api/v1/matches/${Math.trunc(pid)}`,
		);
	}

	/**
	 * Search 13,762 canonical teams and 853 competitions across English, Simplified/Traditional Chinese, and aliases.
	 *
	 * @param q - Multilingual team or competition keyword.
	 * @param options - Optional entity type (`"all"`, `"team"`, `"league"`) and `limit`.
	 * @returns Matched teams and competitions with IPF attack/defense ratings.
	 */
	public async search(
		q: string,
		options: EntitySearchOptions = {},
	): Promise<EntitySearchResponse> {
		const data = await this.getRestJson<EntitySearchResponse>("/api/v1/entities/search", {
			q,
			type: options.type ?? "all",
			limit: options.limit ?? 10,
		});
		if (Array.isArray(data.results)) {
			for (const item of data.results) {
				if (item && typeof item.what_if_sandbox_url === "string") {
					item.what_if_sandbox_url = tagSrcInUrl(item.what_if_sandbox_url, this.source);
				}
			}
		}
		return data;
	}

	/**
	 * Fetch global, country, or competition-filtered IPF attack/defense power rankings
	 * separated into `"club"`, `"national"`, and `"youth"` ecosystems.
	 *
	 * @param options - Optional category, leagueId, 3-letter country code, sort metric, and limit.
	 * @returns Ranked active teams.
	 */
	public async rankings(options: RankingsQueryOptions = {}): Promise<PowerRankingsResponse> {
		return await this.getRestJson<PowerRankingsResponse>("/api/v1/rankings", {
			category: options.category ?? "club",
			league_id: options.leagueId,
			country: options.country,
			sort: options.sort ?? "power",
			limit: options.limit ?? 25,
		});
	}

	/**
	 * Fetch the 93,577-match out-of-sample blind accuracy benchmark (`Log-Loss 1.02347`)
	 * and daily pre-match `SHA-256` calibration settlement ledger.
	 *
	 * @returns Calibration ledger payload.
	 */
	public async ledger(): Promise<Record<string, unknown>> {
		return await this.getRestJson<Record<string, unknown>>("/api/v1/ledger");
	}

	/**
	 * Invoke a read-only JSON-RPC tool directly on GoalPrior's keyless Streamable HTTP MCP endpoint (`/mcp`).
	 *
	 * @param toolName - One of `"list_recent_schedule"`, `"get_match_probabilities"`, `"search_team_or_league"`, or `"get_power_rankings"`.
	 * @param args - Tool input arguments object.
	 * @param requestId - JSON-RPC request identifier (default `1`).
	 * @returns Parsed structured tool response.
	 */
	public async mcpCall<T = Record<string, unknown>>(
		toolName: string,
		args: Record<string, unknown>,
		requestId: number = 1,
	): Promise<T> {
		const rpc = await this.requestJson<{
			result?: { structuredContent?: T; content?: Array<{ text: string }> };
			error?: { code: number; message: string };
		}>(this.mcpUrl, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json",
				"user-agent": `goalprior-math-ts/${PACKAGE_VERSION}`,
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: requestId,
				method: "tools/call",
				params: {
					name: toolName,
					arguments: args,
				},
			}),
		});
		if (rpc.error) {
			throw new Error(`GoalPrior MCP error (${rpc.error.code}): ${rpc.error.message}`);
		}
		if (rpc.result?.structuredContent !== undefined) {
			return rpc.result.structuredContent;
		}
		const text = rpc.result?.content?.[0]?.text ?? "{}";
		return JSON.parse(text) as T;
	}

	/**
	 * Fetch the pure 31-year historical score prior for a fixture by `pid` or `(homeTeam, awayTeam)`.
	 *
	 * Scheduled fixtures in `[-3d, +7d]` return full `1X2`, expected goals (`λ`), FPL Clean Sheet %,
	 * and pre-match `SHA-256` seals. Unscheduled or cross-league matchups return `in_active_schedule: false`
	 * along with a pre-filled browser What-If Sandbox link (`what_if_sandbox_url`).
	 *
	 * @param query - Either `{ pid }` or `{ homeTeam, awayTeam }` plus optional `lang`.
	 * @returns Scheduled match prior or pre-filled browser What-If Sandbox route.
	 */
	public async getMatchPrior(query: MatchPriorQuery): Promise<MatchPriorResult> {
		const args: Record<string, unknown> = { lang: query.lang ?? "en" };
		if (query.pid !== undefined) {
			args.pid = Math.trunc(query.pid);
		} else {
			const h = (query.homeTeam ?? "").trim();
			const a = (query.awayTeam ?? "").trim();
			if (!h || !a) {
				throw new Error("Provide either 'pid' or both 'homeTeam' and 'awayTeam'.");
			}
			args.home_team = h;
			args.away_team = a;
		}

		const res = await this.mcpCall<MatchPriorResult>("get_match_probabilities", args);
		if (!res.in_active_schedule) {
			const hId =
				typeof res.resolved_home_team?.id === "number" ? res.resolved_home_team.id : null;
			const aId =
				typeof res.resolved_away_team?.id === "number" ? res.resolved_away_team.id : null;
			res.what_if_sandbox_url = buildSandboxUrl(hId, aId, {
				src: this.source,
				origin: this.origin,
			});
			if (typeof res.guidance === "string") {
				res.guidance = tagSrcInUrl(res.guidance, this.source);
			}
		} else if (res.match && typeof res.match === "object") {
			const links = (res.match as { links?: Record<string, unknown> }).links;
			if (links && typeof links.interactive_6x6_heatmap === "string") {
				links.interactive_6x6_heatmap = tagSrcInUrl(links.interactive_6x6_heatmap, this.source);
			}
		}
		return res;
	}
}

/**
 * Convenience function to fetch active `[-3d, +7d]` scheduled match priors in a single call.
 *
 * @param options - Schedule filter options plus optional custom `origin`.
 * @returns Filtered schedule probability cards.
 */
export async function fetchSchedulePriors(
	options: ScheduleQueryOptions & { origin?: string } = {},
): Promise<ScheduleListResponse> {
	return await new GoalPriorClient({ origin: options.origin }).listSchedule(options);
}

/**
 * Convenience function to fetch a scheduled match prior or pre-filled What-If Sandbox URL (`src=jsr`).
 *
 * @param homeOrQuery - Either a `MatchPriorQuery` object or the Home team name string.
 * @param awayTeam - Away team name string when `homeOrQuery` is a string.
 * @param options - Optional `lang` and `origin` overrides.
 * @returns Scheduled match prior or pre-filled browser What-If Sandbox route.
 */
export async function fetchMatchPrior(
	homeOrQuery: string | MatchPriorQuery,
	awayTeam?: string,
	options: { lang?: "en" | "zh-CN" | "zh-HK"; origin?: string } = {},
): Promise<MatchPriorResult> {
	const client = new GoalPriorClient({ origin: options.origin });
	if (typeof homeOrQuery === "string") {
		return await client.getMatchPrior({
			homeTeam: homeOrQuery,
			awayTeam,
			lang: options.lang,
		});
	}
	return await client.getMatchPrior(homeOrQuery);
}

/**
 * Convenience function to fetch global or competition-filtered IPF attack/defense team rankings.
 *
 * @param options - Rankings filter options plus optional custom `origin`.
 * @returns Ranked active teams.
 */
export async function fetchPowerRankings(
	options: RankingsQueryOptions & { origin?: string } = {},
): Promise<PowerRankingsResponse> {
	return await new GoalPriorClient({ origin: options.origin }).rankings(options);
}
