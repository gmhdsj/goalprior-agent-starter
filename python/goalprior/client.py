"""Zero-dependency read-only REST & Streamable HTTP MCP client for GoalPrior (`https://goalprior.com`).

Scheduled fixtures in the active `[-3d, +7d]` window return byte-identical pre-match SHA-256 sealed
probabilities; unscheduled or cross-league What-If matchups automatically return a pre-filled browser
sandbox deep link (`https://goalprior.com/#tab=sandbox&home=...&away=...&src=pypi`).
"""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from typing import Any, Dict, Optional

DEFAULT_ORIGIN = "https://goalprior.com"
PACKAGE_VERSION = "2.2.0"


def build_sandbox_url(
    home_id: Optional[int] = None,
    away_id: Optional[int] = None,
    *,
    league_id: Optional[int] = None,
    neutral: bool = False,
    src: str = "pypi",
    origin: str = DEFAULT_ORIGIN,
) -> str:
    """Build a pre-filled GoalPrior browser What-If Sandbox deep link."""
    params: Dict[str, str] = {"tab": "sandbox"}
    if home_id is not None:
        params["home"] = str(int(home_id))
    if away_id is not None:
        params["away"] = str(int(away_id))
    if league_id is not None:
        params["league"] = str(int(league_id))
    if neutral:
        params["neutral"] = "1"
    if src:
        params["src"] = src
    return f"{origin.rstrip('/')}/#{urllib.parse.urlencode(params)}"


def _tag_src_in_url(url: str, src: str) -> str:
    if not url or not src:
        return url
    if "src=mcp" in url:
        return url.replace("src=mcp", f"src={urllib.parse.quote(src, safe='')}")
    if "#tab=sandbox" in url and "src=" not in url:
        return f"{url}&src={urllib.parse.quote(src, safe='')}"
    return url


class GoalPriorClient:
    """Zero-dependency read-only client for GoalPrior REST & Streamable HTTP MCP."""

    def __init__(
        self,
        origin: str = DEFAULT_ORIGIN,
        timeout: float = 15.0,
        source: str = "pypi",
    ) -> None:
        self.origin = origin.rstrip("/")
        self.mcp_url = f"{self.origin}/mcp"
        self.timeout = timeout
        self.source = source or "pypi"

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
                "User-Agent": f"goalprior-python/{PACKAGE_VERSION}",
            },
        )
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def manifest(self) -> Dict[str, Any]:
        """Fetch active static bundle manifest, schedule window dates, and SHA-256 seals."""
        return self._get_json("/api/v1/manifest")

    def list_schedule(
        self,
        date: Optional[str] = None,
        tz: str = "UTC",
        league_id: Optional[int] = None,
        q: Optional[str] = None,
        status: str = "scheduled",
        limit: int = 25,
    ) -> Dict[str, Any]:
        """List pre-generated fixtures and objective 1X2 / lambda / Clean Sheet priors in [-3d, +7d]."""
        data = self._get_json(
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
        for m in data.get("matches", []):
            if isinstance(m, dict) and isinstance(m.get("workbench_url"), str):
                wb = m["workbench_url"]
                if "src=" not in wb:
                    m["workbench_url"] = f"{wb}&src={urllib.parse.quote(self.source, safe='')}"
        return data

    def get_match(self, pid: int) -> Dict[str, Any]:
        """Fetch full 360-degree Dixon-Coles market sheet and pre-match SHA-256 seal for a scheduled match ID."""
        return self._get_json(f"/api/v1/matches/{int(pid)}")

    def search(self, q: str, entity_type: str = "all", limit: int = 10) -> Dict[str, Any]:
        """Multilingual search across 13,762 teams and 853 competitions (EN / zh-CN / zh-HK / aliases)."""
        data = self._get_json(
            "/api/v1/entities/search",
            {"q": q, "type": entity_type, "limit": limit},
        )
        for item in data.get("results", []):
            if isinstance(item, dict) and isinstance(item.get("what_if_sandbox_url"), str):
                item["what_if_sandbox_url"] = _tag_src_in_url(item["what_if_sandbox_url"], self.source)
        return data

    def rankings(
        self,
        category: str = "club",
        league_id: Optional[int] = None,
        country: Optional[str] = None,
        sort: str = "power",
        limit: int = 25,
    ) -> Dict[str, Any]:
        """Fetch Hierarchical Empirical Bayes IPF power rankings ('club' | 'national' | 'youth')."""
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

    def ledger(self) -> Dict[str, Any]:
        """Fetch 93,577-match out-of-sample blind accuracy benchmark & daily SHA-256 settlement ledger."""
        return self._get_json("/api/v1/ledger")

    def mcp_call(self, tool_name: str, arguments: Dict[str, Any], req_id: int = 1) -> Dict[str, Any]:
        """Invoke a read-only tool on GoalPrior's keyless Streamable HTTP MCP endpoint."""
        payload = {
            "jsonrpc": "2.0",
            "id": req_id,
            "method": "tools/call",
            "params": {
                "name": tool_name,
                "arguments": arguments,
            },
        }
        req = urllib.request.Request(
            self.mcp_url,
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": f"goalprior-python/{PACKAGE_VERSION}",
            },
        )
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            rpc = json.loads(resp.read().decode("utf-8"))
        if "error" in rpc:
            raise RuntimeError(f"GoalPrior MCP error: {rpc['error']}")
        result = rpc["result"]
        if "structuredContent" in result:
            return result["structuredContent"]
        return json.loads(result["content"][0]["text"])

    def get_match_prior(
        self,
        home_team: Optional[str] = None,
        away_team: Optional[str] = None,
        *,
        pid: Optional[int] = None,
        lang: str = "en",
    ) -> Dict[str, Any]:
        """Fetch pure 31-year historical score prior for a fixture by ``pid`` or ``(home_team, away_team)``.

        If the matchup is scheduled within the active ``[-3d, +7d]`` window, returns full 1X2, expected goals
        (lambda), FPL Clean Sheet %, balanced Goal-Difference/Totals lines, and pre-match SHA-256 seal.
        If unscheduled or cross-league, returns ``in_active_schedule=False`` with a pre-filled browser
        What-If Sandbox URL tagged with ``src=pypi``.
        """
        args: Dict[str, Any] = {"lang": lang}
        if pid is not None:
            args["pid"] = int(pid)
        else:
            if not home_team or not away_team:
                raise ValueError("Provide either 'pid' or both 'home_team' and 'away_team'.")
            args["home_team"] = str(home_team).strip()
            args["away_team"] = str(away_team).strip()

        res = self.mcp_call("get_match_probabilities", args)
        if not res.get("in_active_schedule"):
            home_obj = res.get("resolved_home_team")
            away_obj = res.get("resolved_away_team")
            h_id = int(home_obj["id"]) if isinstance(home_obj, dict) and "id" in home_obj else None
            a_id = int(away_obj["id"]) if isinstance(away_obj, dict) and "id" in away_obj else None
            sb_url = build_sandbox_url(h_id, a_id, src=self.source, origin=self.origin)
            res["what_if_sandbox_url"] = sb_url
            if isinstance(res.get("guidance"), str):
                res["guidance"] = _tag_src_in_url(res["guidance"], self.source)
        else:
            match_obj = res.get("match")
            if isinstance(match_obj, dict) and isinstance(match_obj.get("links"), dict):
                hm = match_obj["links"].get("interactive_6x6_heatmap")
                if isinstance(hm, str):
                    match_obj["links"]["interactive_6x6_heatmap"] = _tag_src_in_url(hm, self.source)
            if isinstance(res.get("interactive_6x6_heatmap_note"), str):
                res["interactive_6x6_heatmap_note"] = _tag_src_in_url(
                    res["interactive_6x6_heatmap_note"], self.source
                )
        return res


def fetch_schedule_priors(
    date: Optional[str] = None,
    *,
    tz: str = "UTC",
    league_id: Optional[int] = None,
    q: Optional[str] = None,
    status: str = "scheduled",
    limit: int = 25,
    origin: str = DEFAULT_ORIGIN,
) -> Dict[str, Any]:
    """Convenience wrapper to fetch active [-3d, +7d] scheduled match priors."""
    return GoalPriorClient(origin=origin).list_schedule(
        date=date,
        tz=tz,
        league_id=league_id,
        q=q,
        status=status,
        limit=limit,
    )


def fetch_match_prior(
    home_team: Optional[str] = None,
    away_team: Optional[str] = None,
    *,
    pid: Optional[int] = None,
    lang: str = "en",
    origin: str = DEFAULT_ORIGIN,
) -> Dict[str, Any]:
    """Convenience wrapper to fetch a scheduled match prior or pre-filled What-If Sandbox URL (`src=pypi`)."""
    return GoalPriorClient(origin=origin).get_match_prior(
        home_team=home_team,
        away_team=away_team,
        pid=pid,
        lang=lang,
    )


def fetch_power_rankings(
    category: str = "club",
    *,
    league_id: Optional[int] = None,
    country: Optional[str] = None,
    sort: str = "power",
    limit: int = 25,
    origin: str = DEFAULT_ORIGIN,
) -> Dict[str, Any]:
    """Convenience wrapper to fetch global or competition-filtered IPF attack/defense rankings."""
    return GoalPriorClient(origin=origin).rankings(
        category=category,
        league_id=league_id,
        country=country,
        sort=sort,
        limit=limit,
    )
