# Build stage for the storefront, served by nginx as a standalone origin.
#   docker build -f frontend/Dockerfile -t gautam-store-web .
#
# This is only appropriate when the storefront is deliberately hosted somewhere
# other than the API. The session and CSRF cookies are SameSite=Lax/Strict, so a
# separate origin means the browser will not send them to /api and sign-in will
# not survive a reload. The supported deployment is the combined image built
# from backend/Dockerfile, which serves both from one host; use this one to put
# the static files behind a CDN, and accept that auth then needs the cookie
# policy in README.md changed to SameSite=None; Secure.
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN npm ci --workspace frontend --include-workspace-root

COPY frontend ./frontend

# The API base URL is baked in at build time because Vite inlines env vars, so
# it must be passed as a build arg, not a runtime variable.
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build --workspace frontend

FROM nginx:1.27-alpine AS runtime

# `try_files` is what makes a hard refresh of /account/orders serve the app
# instead of a 404 from nginx.
COPY --from=build /app/frontend/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
