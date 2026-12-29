# Multi-stage web image for Toko Cung Explorers (TanStack Start / Nitro)
#
# Default target = production (CloudPanel / docker compose).
# Dev: docker-compose.dev.yml sets target: dev

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Match the peer dependency layout used to generate package-lock.json.
RUN npm ci --legacy-peer-deps --no-audit --no-fund

# Match simulation can be updated without compiling or bundling the web client.
FROM node:22-alpine AS realtime
WORKDIR /app
COPY --from=deps /app/node_modules/ws ./node_modules/ws
COPY relay ./relay
RUN mkdir /app/kaldera && chown node:node /app/kaldera
USER node
CMD ["node", "relay/server.mjs"]

FROM deps AS build
WORKDIR /app
COPY . .
# VITE_* di-bake saat build (browser bundle)
ARG VITE_SUPABASE_URL=
ARG VITE_SUPABASE_PUBLISHABLE_KEY=
ARG VITE_SUPABASE_PROJECT_ID=
ARG VITE_REALTIME_URL=
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_SUPABASE_PROJECT_ID=$VITE_SUPABASE_PROJECT_ID
ENV VITE_REALTIME_URL=$VITE_REALTIME_URL
# Prefer Node server output (Lovable default may be Cloudflare).
ENV NITRO_PRESET=node-server
RUN npm run build && test -f .output/server/index.mjs

FROM deps AS dev
WORKDIR /app
COPY . .
ARG VITE_SUPABASE_URL=
ARG VITE_SUPABASE_PUBLISHABLE_KEY=
ARG VITE_SUPABASE_PROJECT_ID=
ARG VITE_REALTIME_URL=
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_SUPABASE_PROJECT_ID=$VITE_SUPABASE_PROJECT_ID
ENV VITE_REALTIME_URL=$VITE_REALTIME_URL
EXPOSE 8080
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "8080"]

FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
# Nitro's Node preset includes public assets and server dependencies.
COPY --from=build /app/.output ./.output
USER node
EXPOSE 8080
CMD ["node", ".output/server/index.mjs"]
