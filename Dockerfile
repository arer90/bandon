# BandOn Demo — Render Free Docker (Unified Frontend + Agent API + MCP + Free Cloud LLM Router)
FROM node:22-slim

WORKDIR /app

# Install dependencies cleanly
COPY package.json package-lock.json ./
RUN npm ci

# Copy project source & pre-rendered neural MP3 tracks
COPY . .

# Build hardened frontend bundle into dist/ and grant ownership to non-root node user
RUN npm run build && chown -R node:node /app

ENV NODE_ENV=production
ENV PORT=10000
ENV HOST=0.0.0.0
EXPOSE 10000

USER node

CMD ["npx", "tsx", "server/index.ts"]
