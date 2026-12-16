# Security Policy

## Architecture & Zero-Credential Boundary

`goalprior-agent-starter` (including the `goalprior` Python package, `@goalprior/math` TypeScript package, `goalprior-mcp` npm package, and the `goalprior/mcp` / `ghcr.io/gmhdsj/goalprior-mcp` container images) is designed around strict least-privilege security boundaries:

1. **Zero API Keys or User Secrets**: All GoalPrior MCP (`/mcp`) and OpenAPI (`/api/v1/*`) endpoints are read-only and keyless. No credentials, tokens, cookies, or personal data are collected or transmitted.
2. **Zero Runtime Third-Party Dependencies**: Both the Node.js `stdio` container bridge (`bin/goalprior-mcp-bridge.mjs`), the Python SDK (`python/goalprior`), and the TypeScript math kernel (`packages/math`) use 100% standard-library / built-in runtime APIs with zero third-party `node_modules` or PyPI dependencies.
3. **Non-Root Container Execution**: Official OCI images (`goalprior/mcp` and `ghcr.io/gmhdsj/goalprior-mcp`) run strictly as an unprivileged `node` user on `node:22-alpine`.
4. **Pre-Match Cryptographic Integrity**: All scheduled match probability sheets published on [goalprior.com](https://goalprior.com) are sealed prior to kickoff with canonical `SHA-256` digests verifiable locally via WebCrypto.

## Supported Versions

| Component | Supported Version | Status |
| :--- | :--- | :--- |
| Container Image (`goalprior/mcp`, `ghcr.io/gmhdsj/goalprior-mcp`) | `2.2.x` (`latest`) | Supported |
| Python SDK (`goalprior` on PyPI) | `2.2.x` | Supported |
| TypeScript Math SDK (`@goalprior/math` on JSR & npm) | `2.2.x` | Supported |
| Node CLI Bridge (`goalprior-mcp` on npm) | `2.1.x+` | Supported |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities. Instead, report suspected vulnerabilities via either:

1. **GitHub Private Vulnerability Reporting**: [Report a vulnerability on GitHub](https://github.com/gmhdsj/goalprior-agent-starter/security/advisories/new)
2. **Security Contact Email**: `ops@goalprior.com`

We acknowledge security reports within 48 hours and publish coordinated fixes promptly.
