# Build stage for the storefront. The runtime stage only serves static files.
#   docker build -f frontend/Dockerfile -t gautam-store-web .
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
