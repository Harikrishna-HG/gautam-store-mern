# Single-stage image for the API. Build from the repository root so the
# workspace lockfile is used:
#   docker build -f backend/Dockerfile -t gautam-store-api .
FROM node:22-alpine AS build

WORKDIR /app

# Copy only what the install needs first so the layer caches across code edits.
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN npm ci --workspace backend --include-workspace-root

COPY backend ./backend

RUN npm run build --workspace backend

# Drop dev dependencies from the image that actually runs.
RUN npm prune --omit=dev --workspace backend

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

# Never run the API as root.
RUN addgroup -S app && adduser -S app -G app

COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/backend/package.json ./package.json
COPY --from=build --chown=app:app /app/backend/dist ./dist

USER app
EXPOSE 10000

# Render (and Docker) send SIGTERM; the server closes connections gracefully.
STOPSIGNAL SIGTERM
CMD ["node", "dist/server.js"]
