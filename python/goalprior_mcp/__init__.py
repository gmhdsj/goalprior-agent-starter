"""GoalPrior zero-dependency Python client & stdio MCP bridge."""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from typing import Any, Dict, Optional

__version__ = "2.1.0"
DEFAULT_ORIGIN = "https://goalprior.com"


class GoalPriorClient:
    """Zero-dependency read-only client for GoalPrior REST & Streamable HTTP MCP."""

    def __init__(self, origin: str = DEFAULT_ORIGIN, timeout: float = 15.0) -> None:
        self.origin = origin.rstrip("/")
        self.mcp_url = f"{self.origin}/mcp"
        self.timeout = timeout

    def _get_json(self, path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        qs = ""
        if params:
            clean = {k: v for k, v in params.items() if v is not None}
            if clean:
                qs = "?" + urllib.parse.urlencode(clean)
        req = urllib.request.Request(
            f"{self.origin}{path}{qs}",
            headers={
                "Accept": "application/json",
                "User-Agent": f"goalprior-python/{__version__}",
            },
        )
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def list_schedule(
        self,
        date: Optional[str] = None,
        tz: str = "UTC",
        league_id: Optional[int] = None,
        q: Optional[str] = None,
        status: str = "scheduled",
        limit: int = 25,
    ) -> Dict[str, Any]:
        return self._get_json(
            "/api/v1/schedule",
            {
                "date": date,
                "tz": tz,
                "league_id": league_id,
                "q": q,
                "status": status,
                "limit": limit,
            },
        )

    def get_match(self, pid: int) -> Dict[str, Any]:
        return self._get_json(f"/api/v1/matches/{int(pid)}")

    def search(self, q: str, entity_type: str = "all", limit: int = 10) -> Dict[str, Any]:
        return self._get_json(
            "/api/v1/entities/search",
            {"q": q, "type": entity_type, "limit": limit},
        )

    def rankings(
        self,
        category: str = "club",
        league_id: Optional[int] = None,
        country: Optional[str] = None,
        sort: str = "power",
        limit: int = 25,
    ) -> Dict[str, Any]:
        return self._get_json(
            "/api/v1/rankings",
            {
                "category": category,
                "league_id": league_id,
                "country": country,
                "sort": sort,
                "limit": limit,
            },
        )
