# BandOn Demo — Hugging Face Docker Space (Unified Frontend + Agent API + MCP + HF Inference Router)
FROM node:22-slim

WORKDIR /app

# Install dependencies cleanly
COPY package.json package-lock.json ./
RUN npm ci

# Copy project source & pre-rendered neural MP3 tracks
COPY . .

# Build hardened frontend bundle into dist/
RUN npm run build

# Hugging Face Spaces routes traffic to port 7860 by default
ENV NODE_ENV=production
ENV PORT=7860
ENV HOST=0.0.0.0
EXPOSE 7860

CMD ["npx", "tsx", "server/index.ts"]
