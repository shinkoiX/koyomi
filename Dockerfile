FROM node:22-bookworm-slim AS build

WORKDIR /app

ARG KOYOMI_VERSION=0.0.0
ENV VITE_KOYOMI_VERSION=${KOYOMI_VERSION}

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime

ENV HOST=0.0.0.0
ENV NODE_ENV=production
ENV PORT=4000

WORKDIR /app

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

VOLUME ["/app/data", "/app/library"]
EXPOSE 4000

CMD ["npm", "start"]
