FROM node:24-bookworm-slim AS build
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @phobos/api build

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/apps/api/dist/index.cjs ./index.cjs
COPY --from=build /app/apps/api/package.json ./package.json
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "index.cjs"]
