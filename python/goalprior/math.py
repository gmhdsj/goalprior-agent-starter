"""Pure Python 3.9+ standard-library mathematical core for GoalPrior.

Implements:
1. Hyun Song Shin (1993, Economic Journal) 5-method probability normalization (`shin_devig`)
   for decimal multipliers (> 1.0) or prediction-market YES contract prices in (0, 1).
2. Dixon & Coles (1997, JRSS-C) 16x16 bivariate Poisson low-score correlation matrix
   (`dixon_coles_matrix` & `dixon_coles_summary`), including FPL Clean Sheet %, Team 2+ Goals %,
   and exact zero-margin quarter-line (.0 / .25 / .5 / .75) handicap & totals pricing.
3. 2D Newton-Raphson implied expected-goals solver (`invert_1x2_to_lambdas`).
4. Kullback-Leibler divergence (`kl_divergence`).

100% pure mathematical statistics — zero third-party dependencies, zero commercial feed inputs.
"""

from __future__ import annotations

import math
from typing import Callable, Dict, Iterable, List, Sequence, Tuple

MAX_GOALS = 16


def _clip(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def _safe_fair_index(p: float, cap: float = 9999.0) -> float:
    if not math.isfinite(p) or p <= 1e-9:
        return cap
    return min(1.0 / p, cap)


def _bisect(
    fn: Callable[[float], float],
    lo: float,
    hi: float,
    tol: float = 1e-12,
    max_iter: int = 96,
) -> float:
    a = lo
    b = hi
    fa = fn(a)
    fb = fn(b)
    if fa * fb > 0.0:
        raise ValueError("Root is not bracketed in bisection interval.")
    for _ in range(max_iter):
        mid = 0.5 * (a + b)
        fm = fn(mid)
        if abs(fm) < tol or 0.5 * (b - a) < tol:
            return mid
        if fa * fm <= 0.0:
            b = mid
        else:
            a = mid
            fa = fm
    return 0.5 * (a + b)


def _parse_raw_implied_probs(
    values: Iterable[float],
    input_kind: str = "auto",
) -> Tuple[List[float], str]:
    vals = [float(x) for x in values]
    if len(vals) < 2:
        raise ValueError("At least 2 mutually exclusive outcome values are required.")
    if any((not math.isfinite(x)) or x <= 0.0 for x in vals):
        raise ValueError(f"All values must be finite positive numbers; got {vals!r}")

    kind = input_kind.strip().lower()
    if kind == "auto":
        if all(x > 1.0 for x in vals):
            kind = "decimal"
        elif all(0.0 < x < 1.0 for x in vals):
            kind = "probability"
        else:
            raise ValueError(
                "Ambiguous input values: pass all decimal multipliers > 1.0 (e.g. [2.10, 3.40, 3.60]) "
                "or all raw contract prices / probabilities in (0, 1) (e.g. [0.50, 0.28, 0.26]), "
                "or set input_kind='decimal' / 'probability' explicitly."
            )

    if kind == "decimal":
        if any(x <= 1.0 for x in vals):
            raise ValueError(f"Decimal multipliers must be strictly > 1.0; got {vals!r}")
        return [1.0 / x for x in vals], "decimal"
    if kind in ("probability", "prob", "yes_price", "yes_prices"):
        if any(x >= 1.0 for x in vals):
            raise ValueError(f"Raw contract prices / probabilities must be in (0, 1); got {vals!r}")
        return vals, "probability"
    raise ValueError(f"Unsupported input_kind={input_kind!r}; expected 'auto', 'decimal', or 'probability'.")


def _multiplicative_from_q(q: Sequence[float]) -> List[float]:
    qs = sum(q)
    return [x / qs for x in q]


def _additive_from_q(q: Sequence[float]) -> List[float]:
    qs = sum(q)
    adj = (qs - 1.0) / len(q)
    p = [max(1e-6, x - adj) for x in q]
    ps = sum(p)
    return [x / ps for x in p]


def _power_from_q(q: Sequence[float]) -> List[float]:
    qs = sum(q)
    if abs(qs - 1.0) < 1e-9:
        return [x / qs for x in q]

    def obj(k: float) -> float:
        return sum(x**k for x in q) - 1.0

    k_star = _bisect(obj, 1e-6, 1.0) if qs < 1.0 else _bisect(obj, 1.0, 60.0)
    p = [x**k_star for x in q]
    ps = sum(p)
    return [x / ps for x in p]


def _shin_probs_at(z: float, r: Sequence[float]) -> List[float]:
    oma = 1.0 - z
    denom = 2.0 * oma
    return [(math.sqrt(max(0.0, z * z + 4.0 * oma * ri)) - z) / denom for ri in r]


def _shin_from_q(q: Sequence[float]) -> Tuple[List[float], float]:
    qs = sum(q)
    if len(q) == 2:
        # 2-outcome analytical limit as z -> 0 equals equal-margin additive normalization
        p = [max(1e-6, x - 0.5 * (qs - 1.0)) for x in q]
        ps = sum(p)
        return [x / ps for x in p], 0.0
    if qs <= 1.0 + 1e-9:
        return [x / qs for x in q], 0.0
    r = [(x * x) / qs for x in q]
    try:
        z = _bisect(lambda x: sum(_shin_probs_at(x, r)) - 1.0, 1e-9, 1.0 - 1e-9)
    except ValueError:
        return _power_from_q(q), 0.0
    p = _shin_probs_at(z, r)
    ps = sum(p)
    return [x / ps for x in p], max(0.0, z)


def _consensus_from_q(q: Sequence[float], p_shin: Sequence[float] | None = None) -> List[float]:
    pm = _multiplicative_from_q(q)
    pp = _power_from_q(q)
    ps = list(p_shin) if p_shin is not None else _shin_from_q(q)[0]
    g = [
        math.exp(
            (
                math.log(max(1e-12, pm[i]))
                + math.log(max(1e-12, pp[i]))
                + math.log(max(1e-12, ps[i]))
            )
            / 3.0
        )
        for i in range(len(q))
    ]
    gs = sum(g)
    return [x / gs for x in g]


def shin_with_z(
    values: Iterable[float],
    *,
    input_kind: str = "auto",
) -> Tuple[List[float], float]:
    """Solve Shin (1993) normalized probabilities and informed-flow parameter z."""
    q, _ = _parse_raw_implied_probs(values, input_kind=input_kind)
    return _shin_from_q(q)


def multiplicative_devig(values: Iterable[float], *, input_kind: str = "auto") -> List[float]:
    """Proportional normalization p_i = q_i / sum(q)."""
    q, _ = _parse_raw_implied_probs(values, input_kind=input_kind)
    return _multiplicative_from_q(q)


def additive_devig(values: Iterable[float], *, input_kind: str = "auto") -> List[float]:
    """Equal-deduction normalization p_i = q_i - (sum(q) - 1) / K."""
    q, _ = _parse_raw_implied_probs(values, input_kind=input_kind)
    return _additive_from_q(q)


def power_devig(values: Iterable[float], *, input_kind: str = "auto") -> List[float]:
    """Power-law normalization p_i = q_i^k such that sum(p_i) = 1."""
    q, _ = _parse_raw_implied_probs(values, input_kind=input_kind)
    return _power_from_q(q)


def consensus_devig(values: Iterable[float], *, input_kind: str = "auto") -> List[float]:
    """Log-geometric consensus of Multiplicative, Power, and Shin (1993) normalizations."""
    q, _ = _parse_raw_implied_probs(values, input_kind=input_kind)
    return _consensus_from_q(q)


def shin_devig(
    values: Iterable[float],
    *,
    input_kind: str = "auto",
) -> Dict[str, object]:
    """Compute all 5 academic normalization methods (Shin 1993, Power, Consensus, Multiplicative, Additive).

    Accepts either:
      - Decimal multipliers > 1.0, e.g. ``[2.05, 3.45, 3.75]``
      - Prediction-market YES contract prices in (0, 1), e.g. ``[0.50, 0.28, 0.26]``
    """
    raw_list = [float(x) for x in values]
    q, resolved_kind = _parse_raw_implied_probs(raw_list, input_kind=input_kind)
    q_sum = sum(q)
    ovr = q_sum - 1.0
    pay = 1.0 / q_sum
    p_shin, z_val = _shin_from_q(q)

    method_vectors: Dict[str, List[float]] = {
        "shin": p_shin,
        "power": _power_from_q(q),
        "consensus": _consensus_from_q(q, p_shin=p_shin),
        "multiplicative": _multiplicative_from_q(q),
        "additive": _additive_from_q(q),
    }

    methods_out: Dict[str, Dict[str, List[float]]] = {}
    for name, p in method_vectors.items():
        methods_out[name] = {
            "probs": [round(x, 6) for x in p],
            "probs_pct": [round(x * 100.0, 3) for x in p],
            "fair_odds": [round(1.0 / max(x, 1e-9), 4) for x in p],
        }

    input_odds = (
        [round(x, 4) for x in raw_list]
        if resolved_kind == "decimal"
        else [round(1.0 / max(x, 1e-9), 4) for x in q]
    )

    return {
        "input_kind": resolved_kind,
        "input_values": [round(x, 6) for x in raw_list],
        "input_odds": input_odds,
        "implied_probs": [round(x, 6) for x in q],
        "implied_probs_pct": [round(x * 100.0, 3) for x in q],
        "overround_pct": round(ovr * 100.0, 3),
        "payout_pct": round(pay * 100.0, 3),
        "shin_z": round(z_val, 5),
        "methods": methods_out,
    }


def _poisson_pmf(lam: float, max_goals: int) -> List[float]:
    pmf = [0.0] * max_goals
    p = math.exp(-lam)
    pmf[0] = p
    for k in range(1, max_goals):
        p = (p * lam) / k
        pmf[k] = p
    return pmf


def _nbinom_pmf(lam: float, r: float, max_goals: int) -> List[float]:
    pmf = [0.0] * max_goals
    prob = r / (r + lam)
    q = 1.0 - prob
    p = prob**r
    pmf[0] = p
    for k in range(1, max_goals):
        p = (p * (k - 1.0 + r) * q) / k
        pmf[k] = p
    return pmf


def dixon_coles_matrix(
    lambda_home: float,
    lambda_away: float,
    *,
    rho: float = -0.11,
    max_goals: int = MAX_GOALS,
    family: str = "dc",
    nb_k: float = 12.0,
) -> List[List[float]]:
    """Build an exact normalized GxG (default 16x16) bivariate scoreline probability matrix.

    ``matrix[i][j]`` is P(Home Goals = i, Away Goals = j), normalized so all cells sum to 1.0.
    Supports ``family='dc'`` (Dixon-Coles low-score correlation, default ``rho=-0.11``),
    ``family='poisson'`` (independent Poisson), and ``family='nb'`` (Negative Binomial).
    """
    if max_goals < 6:
        raise ValueError("max_goals must be >= 6")
    lh = _clip(float(lambda_home), 0.03, 12.0)
    la = _clip(float(lambda_away), 0.03, 12.0)
    fam = family.strip().lower()
    if fam not in ("dc", "poisson", "nb"):
        raise ValueError(f"Unsupported distribution family={family!r}; expected 'dc', 'poisson', or 'nb'.")

    fh = _nbinom_pmf(lh, nb_k, max_goals) if fam == "nb" else _poisson_pmf(lh, max_goals)
    fa = _nbinom_pmf(la, nb_k, max_goals) if fam == "nb" else _poisson_pmf(la, max_goals)

    mat: List[List[float]] = [[fh[i] * fa[j] for j in range(max_goals)] for i in range(max_goals)]

    if fam == "dc" and abs(rho) > 1e-9:
        mat[0][0] *= _clip(1.0 - lh * la * rho, 0.05, 4.0)
        mat[0][1] *= _clip(1.0 + lh * rho, 0.05, 4.0)
        mat[1][0] *= _clip(1.0 + la * rho, 0.05, 4.0)
        mat[1][1] *= _clip(1.0 - rho, 0.05, 4.0)

    total = 0.0
    for i in range(max_goals):
        row = mat[i]
        for j in range(max_goals):
            if row[j] < 0.0:
                row[j] = 0.0
            total += row[j]

    inv = 1.0 / max(total, 1e-15)
    for i in range(max_goals):
        row = mat[i]
        for j in range(max_goals):
            row[j] *= inv

    return mat


def probs_1x2_from_matrix(matrix: Sequence[Sequence[float]]) -> Tuple[float, float, float]:
    """Extract (p_home, p_draw, p_away) from a GxG joint scoreline probability matrix."""
    g = len(matrix)
    ph = 0.0
    pd = 0.0
    pa = 0.0
    for i in range(g):
        row = matrix[i]
        for j in range(g):
            v = row[j]
            if i > j:
                ph += v
            elif i == j:
                pd += v
            else:
                pa += v
    tot = max(ph + pd + pa, 1e-15)
    return ph / tot, pd / tot, pa / tot


def zero_ev_handicap_prob(matrix: Sequence[Sequence[float]], pos_line: float) -> float:
    """Zero-margin fair home cover probability for quarter/half/whole goal-difference line ``pos_line``.

    ``pos_line > 0`` means Home gives ``pos_line`` goals (traditional Asian Handicap ``-pos_line``).
    Exact push (0) and quarter-ball half-win / half-loss (+/-0.5) accounting guarantees p_home + p_away == 1.
    """
    g = len(matrix)
    w_eff = 0.0
    l_eff = 0.0
    for i in range(g):
        row = matrix[i]
        for j in range(g):
            v = row[j]
            x = (i - j) - pos_line
            if x > 0.30:
                w_eff += v
            elif x > 0.15:
                w_eff += 0.5 * v
            elif x < -0.30:
                l_eff += v
            elif x < -0.15:
                l_eff += 0.5 * v
    return _clip(w_eff / max(w_eff + l_eff, 1e-12), 1e-6, 1.0 - 1e-6)


def zero_ev_totals_prob(matrix: Sequence[Sequence[float]], total_line: float) -> float:
    """Zero-margin fair Over probability for quarter/half/whole total-goals line ``total_line``."""
    g = len(matrix)
    o_eff = 0.0
    u_eff = 0.0
    for i in range(g):
        row = matrix[i]
        for j in range(g):
            v = row[j]
            x = (i + j) - total_line
            if x > 0.30:
                o_eff += v
            elif x > 0.15:
                o_eff += 0.5 * v
            elif x < -0.30:
                u_eff += v
            elif x < -0.15:
                u_eff += 0.5 * v
    return _clip(o_eff / max(o_eff + u_eff, 1e-12), 1e-6, 1.0 - 1e-6)


def dixon_coles_summary(
    lambda_home: float,
    lambda_away: float,
    *,
    rho: float = -0.11,
    max_goals: int = MAX_GOALS,
    family: str = "dc",
) -> Dict[str, object]:
    """Generate a full statistical pricing & FPL milestone summary from (lambda_home, lambda_away)."""
    lh = _clip(float(lambda_home), 0.05, 9.0)
    la = _clip(float(lambda_away), 0.05, 9.0)
    mat = dixon_coles_matrix(lh, la, rho=rho, max_goals=max_goals, family=family)
    g = len(mat)
    p_h, p_d, p_a = probs_1x2_from_matrix(mat)

    pmf_h = [sum(mat[i][j] for j in range(g)) for i in range(g)]
    pmf_a = [sum(mat[i][j] for i in range(g)) for j in range(g)]

    cs_home = pmf_a[0]  # Home Clean Sheet = P(Away scores 0)
    cs_away = pmf_h[0]  # Away Clean Sheet = P(Home scores 0)
    two_plus_home = sum(pmf_h[2:])
    two_plus_away = sum(pmf_a[2:])

    p_btts_no = pmf_h[0] + pmf_a[0] - mat[0][0]
    p_btts_yes = max(0.0, 1.0 - p_btts_no)

    over_2_5 = sum(mat[i][j] for i in range(g) for j in range(g) if (i + j) >= 3)

    best_ah_line = 0.0
    best_ah_p = 0.5
    best_ah_gap = 999.0
    for step in range(-16, 17):
        ln = step * 0.25
        ph_cov = zero_ev_handicap_prob(mat, ln)
        gap = abs(ph_cov - 0.5)
        if gap < best_ah_gap:
            best_ah_gap = gap
            best_ah_line = ln
            best_ah_p = ph_cov

    best_ou_line = 2.5
    best_ou_p = 0.5
    best_ou_gap = 999.0
    for step in range(4, 23):
        ln = step * 0.25
        po = zero_ev_totals_prob(mat, ln)
        gap = abs(po - 0.5)
        if gap < best_ou_gap:
            best_ou_gap = gap
            best_ou_line = ln
            best_ou_p = po

    scored = [
        (i, j, mat[i][j])
        for i in range(min(8, g))
        for j in range(min(8, g))
    ]
    scored.sort(key=lambda t: t[2], reverse=True)

    heatmap_6x6 = [[0.0] * 6 for _ in range(6)]
    for i in range(g):
        ii = min(i, 5)
        for j in range(g):
            jj = min(j, 5)
            heatmap_6x6[ii][jj] += mat[i][j]

    ah_display = -best_ah_line if abs(best_ah_line) > 1e-9 else 0.0
    return {
        "lambdas": {
            "home": round(lh, 4),
            "away": round(la, 4),
            "total": round(lh + la, 4),
            "supremacy": round(lh - la, 4),
            "rho": round(float(rho), 4),
            "family": family,
        },
        "probs_1x2": {
            "home": round(p_h, 5),
            "draw": round(p_d, 5),
            "away": round(p_a, 5),
        },
        "fair_1x2": {
            "home": round(_safe_fair_index(p_h), 3),
            "draw": round(_safe_fair_index(p_d), 3),
            "away": round(_safe_fair_index(p_a), 3),
        },
        "clean_sheet": {
            "home": round(cs_home, 5),
            "away": round(cs_away, 5),
        },
        "team_2plus_goals": {
            "home": round(two_plus_home, 5),
            "away": round(two_plus_away, 5),
        },
        "btts": {
            "yes": round(p_btts_yes, 5),
            "no": round(p_btts_no, 5),
        },
        "over_2_5_prob": round(over_2_5, 5),
        "balanced_handicap": {
            "pos_line": round(best_ah_line, 2),
            "handicap_line": round(ah_display, 2),
            "p_home": round(best_ah_p, 5),
            "p_away": round(1.0 - best_ah_p, 5),
            "home_fair_index": round(_safe_fair_index(best_ah_p), 3),
            "away_fair_index": round(_safe_fair_index(1.0 - best_ah_p), 3),
        },
        "balanced_totals": {
            "line": round(best_ou_line, 2),
            "p_over": round(best_ou_p, 5),
            "p_under": round(1.0 - best_ou_p, 5),
            "over_fair_index": round(_safe_fair_index(best_ou_p), 3),
            "under_fair_index": round(_safe_fair_index(1.0 - best_ou_p), 3),
        },
        "top_scores": [
            {
                "score": f"{i}:{j}",
                "prob": round(pr, 5),
                "fair_index": round(_safe_fair_index(pr), 2),
            }
            for i, j, pr in scored[:5]
        ],
        "heatmap_6x6": [[round(v, 5) for v in row] for row in heatmap_6x6],
    }


def invert_1x2_to_lambdas(
    p_home: float,
    p_away: float,
    *,
    rho: float = -0.11,
    iters: int = 25,
) -> Tuple[float, float]:
    """Invert normalized (p_home, p_away) probabilities into implied Dixon-Coles (lambda_home, lambda_away)
    via coarse 14x14 log-grid initialization + damped 2D Newton-Raphson.
    """
    ph_t = _clip(float(p_home), 0.005, 0.985)
    pa_t = _clip(float(p_away), 0.005, 0.985)
    s = ph_t + pa_t
    if s > 0.985:
        ph_t = (ph_t * 0.985) / s
        pa_t = (pa_t * 0.985) / s

    best_u = math.log(1.3)
    best_v = math.log(1.1)
    best_d = float("inf")
    log_min = math.log(0.12)
    log_max = math.log(5.5)
    grid_n = 14
    for iu in range(grid_n):
        u0 = log_min + ((log_max - log_min) * iu) / (grid_n - 1)
        lh0 = math.exp(u0)
        for iv in range(grid_n):
            v0 = log_min + ((log_max - log_min) * iv) / (grid_n - 1)
            la0 = math.exp(v0)
            ph0, _, pa0 = probs_1x2_from_matrix(
                dixon_coles_matrix(lh0, la0, rho=rho, max_goals=12, family="dc")
            )
            d = (ph0 - ph_t) ** 2 + (pa0 - pa_t) ** 2
            if d < best_d:
                best_d = d
                best_u = u0
                best_v = v0

    u = best_u
    v = best_v
    bu = u
    bv = v
    best_err = float("inf")
    h = 1e-4

    for _ in range(iters):
        lh = math.exp(u)
        la = math.exp(v)
        ph, _, pa = probs_1x2_from_matrix(dixon_coles_matrix(lh, la, rho=rho, family="dc"))
        f1 = ph - ph_t
        f2 = pa - pa_t
        err = max(abs(f1), abs(f2))
        if err < best_err:
            best_err = err
            bu = u
            bv = v
        if err < 1e-7:
            break

        phu, _, pau = probs_1x2_from_matrix(
            dixon_coles_matrix(math.exp(u + h), la, rho=rho, family="dc")
        )
        phv, _, pav = probs_1x2_from_matrix(
            dixon_coles_matrix(lh, math.exp(v + h), rho=rho, family="dc")
        )
        a11 = (phu - ph) / h
        a21 = (pau - pa) / h
        a12 = (phv - ph) / h
        a22 = (pav - pa) / h
        det = a11 * a22 - a12 * a21
        if abs(det) < 1e-12:
            det = 1e-12 if det >= 0 else -1e-12
        du = _clip((a22 * f1 - a12 * f2) / det, -0.5, 0.5)
        dv = _clip((-a21 * f1 + a11 * f2) / det, -0.5, 0.5)
        u = _clip(u - du, math.log(0.04), math.log(10.0))
        v = _clip(v - dv, math.log(0.04), math.log(10.0))

    return math.exp(bu), math.exp(bv)


def kl_divergence(p_prior: Sequence[float], p_reference: Sequence[float]) -> float:
    """Compute Kullback-Leibler divergence D_KL(P_prior || P_reference) in nats."""
    if len(p_prior) != len(p_reference) or len(p_prior) == 0:
        raise ValueError("Probability vectors must be non-empty and have equal length.")
    return sum(
        float(p) * math.log(max(float(p), 1e-12) / max(float(q), 1e-12))
        for p, q in zip(p_prior, p_reference)
    )
