# Single image for the whole app: the Express API and the built storefront on
# one origin, which is what keeps the session cookies first-party and the PWA
# installable. Build from the repository root so the workspace lockfile is used:
#   docker build -f backend/Dockerfile -t gautam-store .
FROM node:22-alpine AS build

WORKDIR /app

# Copy only what the install needs first so the layer caches across code edits.
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

# Both workspaces: the API needs its own dependencies, and the storefront build
# needs Vite and the rest of the frontend devDependencies.
RUN npm ci --include-workspace-root

COPY backend ./backend
COPY frontend ./frontend

# VITE_API_URL stays empty: the storefront is served from this same host, so it
# calls /api relatively and no CORS preflight is involved.
RUN npm run build

# Drop dev dependencies from the image that actually runs. The storefront is
# static output, so nothing from the frontend's devDependencies is needed.
RUN npm prune --omit=dev --workspace backend

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

# Never run the API as root.
RUN addgroup -S app && adduser -S app -G app

COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/backend/package.json ./package.json
COPY --from=build --chown=app:app /app/backend/dist ./dist
# The server finds the storefront relative to itself, so no path is configured.
COPY --from=build --chown=app:app /app/frontend/dist ./frontend/dist

USER app
EXPOSE 10000

# Render (and Docker) send SIGTERM; the server closes connections gracefully.
STOPSIGNAL SIGTERM
CMD ["node", "dist/server.js"]
