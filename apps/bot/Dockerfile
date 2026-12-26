# Bunty on Telegram, for an always-on server (docs/launch-setup.md). Build from the repo's top folder:
#   docker build -f apps/bot/Dockerfile -t kyakaru-bot .
FROM node:22-slim
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core packages/core
COPY apps/bot apps/bot
# tsx runs the TypeScript directly, so the dev tools stay in.
RUN pnpm install --frozen-lockfile --filter @kyakaru/bot...
# Who's connected lives here: mount a disk on /data or every restart disconnects everyone.
RUN mkdir -p /data && chown node /data
ENV BOT_HOST=0.0.0.0 BOT_DATA=/data/bot.json
EXPOSE 3011
USER node
WORKDIR /app/apps/bot
CMD ["node", "--import", "tsx", "src/main.ts"]
