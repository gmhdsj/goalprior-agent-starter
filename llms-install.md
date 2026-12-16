# GoalPrior MCP — Automated Installation Instructions (`llms-install.md`)

Use these exact zero-configuration instructions to install **GoalPrior (`com.goalprior/mcp`)** in Cline, Claude Desktop, Cursor, Windsurf, or any MCP client.

## Option 1: Direct Remote Streamable HTTP (Recommended — Zero Local Dependencies)

GoalPrior is a keyless, read-only remote MCP server. No API keys, environment variables, or registration are required.

Add the following entry to your MCP settings configuration (`cline_mcp_settings.json` or `mcp.json`):

```json
{
  "mcpServers": {
    "goalprior": {
      "url": "https://goalprior.com/mcp",
      "disabled": false,
      "autoApprove": [
        "list_recent_schedule",
        "get_match_probabilities",
        "search_team_or_league",
        "get_power_rankings"
      ]
    }
  }
}
```

## Option 2: `stdio` Transport via Zero-Dependency Node.js (>= 18) Bridge

If the host environment requires a local `stdio` command instead of remote HTTP:

```json
{
  "mcpServers": {
    "goalprior": {
      "command": "npx",
      "args": ["-y", "goalprior-mcp"],
      "disabled": false,
      "autoApprove": [
        "list_recent_schedule",
        "get_match_probabilities",
        "search_team_or_league",
        "get_power_rankings"
      ]
    }
  }
}
```

*(Fallback before npm mirror propagation: `"args": ["-y", "github:gmhdsj/goalprior-agent-starter"]`)*

## Option 3: Isolated Multi-Arch Docker Container (`stdio`)

```json
{
  "mcpServers": {
    "goalprior": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "ghcr.io/gmhdsj/goalprior-mcp:latest"],
      "disabled": false,
      "autoApprove": [
        "list_recent_schedule",
        "get_match_probabilities",
        "search_team_or_league",
        "get_power_rankings"
      ]
    }
  }
}
```

## Verification Test

Call `get_power_rankings` with `{"category": "club", "limit": 5}` or `list_recent_schedule` with `{"status": "scheduled", "limit": 5}` to confirm live connectivity to `https://goalprior.com/mcp`.
