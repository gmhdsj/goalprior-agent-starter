"""Backward-compatible namespace shim re-exporting from ``goalprior``."""

from __future__ import annotations

from goalprior import (
    DEFAULT_ORIGIN,
    GoalPriorClient,
    __version__,
    build_sandbox_url,
    dixon_coles_matrix,
    dixon_coles_summary,
    fetch_match_prior,
    fetch_power_rankings,
    fetch_schedule_priors,
    invert_1x2_to_lambdas,
    kl_divergence,
    shin_devig,
)

__all__ = [
    "__version__",
    "DEFAULT_ORIGIN",
    "GoalPriorClient",
    "build_sandbox_url",
    "fetch_schedule_priors",
    "fetch_match_prior",
    "fetch_power_rankings",
    "shin_devig",
    "dixon_coles_matrix",
    "dixon_coles_summary",
    "invert_1x2_to_lambdas",
    "kl_divergence",
]
