"""GoalPrior (`goalprior`) — Pure Historical Football Probability, Dixon-Coles & Shin (1993) Toolkit.

Zero third-party dependencies (Python 3.9+ stdlib only):
- Pure 31-year historical score priors (625,028 matches, 13,762 teams, 853 competitions)
- 5-method Shin (1993) probability normalization (`shin_devig`)
- 16x16 Dixon-Coles low-score correlation scoreline matrix (`dixon_coles_matrix`, `dixon_coles_summary`)
- 2D Newton-Raphson implied expected-goals solver (`invert_1x2_to_lambdas`)
- Keyless read-only REST & Streamable HTTP MCP client + stdio bridge (`GoalPriorClient`, `goalprior-mcp`)
"""

from __future__ import annotations

from .client import (
    DEFAULT_ORIGIN,
    PACKAGE_VERSION,
    GoalPriorClient,
    build_sandbox_url,
    fetch_match_prior,
    fetch_power_rankings,
    fetch_schedule_priors,
)
from .math import (
    MAX_GOALS,
    additive_devig,
    consensus_devig,
    dixon_coles_matrix,
    dixon_coles_summary,
    invert_1x2_to_lambdas,
    kl_divergence,
    multiplicative_devig,
    power_devig,
    probs_1x2_from_matrix,
    shin_devig,
    shin_with_z,
    zero_ev_handicap_prob,
    zero_ev_totals_prob,
)

__version__ = PACKAGE_VERSION

__all__ = [
    "__version__",
    "DEFAULT_ORIGIN",
    "MAX_GOALS",
    "GoalPriorClient",
    "build_sandbox_url",
    "fetch_schedule_priors",
    "fetch_match_prior",
    "fetch_power_rankings",
    "shin_devig",
    "shin_with_z",
    "power_devig",
    "multiplicative_devig",
    "additive_devig",
    "consensus_devig",
    "dixon_coles_matrix",
    "dixon_coles_summary",
    "probs_1x2_from_matrix",
    "zero_ev_handicap_prob",
    "zero_ev_totals_prob",
    "invert_1x2_to_lambdas",
    "kl_divergence",
]
