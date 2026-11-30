FROM node:22-bookworm-slim AS build
WORKDIR /app

RUN npm install -g pnpm@12.6.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1 \
    SKIP_ENV_VALIDATION=true \
    AUTH_TRUST_HOST=true \
    TURSO_CONNECTION_URL=http://127.0.0.1:8080 \
    TURSO_AUTH_TOKEN=local \
    NEXT_PUBLIC_LEGAL_COMPANY_NAME=domi.ninja \
    NEXT_PUBLIC_LEGAL_EMAIL=hello@domi.ninja

RUN pnpm build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/deploy/init-db.mjs ./deploy/init-db.mjs
COPY --from=build --chown=node:node /app/deploy/entrypoint.sh ./deploy/entrypoint.sh

RUN chmod +x /app/deploy/entrypoint.sh

USER node
EXPOSE 3000

ENTRYPOINT ["/app/deploy/entrypoint.sh"]
