FROM node:22-alpine

LABEL io.modelcontextprotocol.server.name="com.goalprior/mcp" \
      org.opencontainers.image.title="GoalPrior Football Match Probabilities & Team Ratings MCP" \
      org.opencontainers.image.description="Keyless pure-historical football match probabilities (1X2, expected goals lambda, FPL Clean Sheet %, 16x16 Dixon-Coles matrix), 31-year IPF team ratings & pre-match SHA-256 seals across 625,028 matches. Zero bookmaker data." \
      org.opencontainers.image.url="https://goalprior.com" \
      org.opencontainers.image.documentation="https://goalprior.com/methodology" \
      org.opencontainers.image.source="https://github.com/gmhdsj/goalprior-agent-starter" \
      org.opencontainers.image.vendor="GoalPrior" \
      org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production \
    GOALPRIOR_RUNTIME=docker \
    GOALPRIOR_MCP_URL=https://goalprior.com/mcp

WORKDIR /app
COPY --chown=node:node package.json LICENSE ./
COPY --chown=node:node bin ./bin

USER node
ENTRYPOINT ["node", "/app/bin/goalprior-mcp-bridge.mjs"]
