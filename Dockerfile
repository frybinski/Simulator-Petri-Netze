# The web application as a container: built with Node, served by nginx.
# Build and run: see docs/DEPLOY.md.
FROM node:22-slim AS build
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts && npx vite build packages/web

FROM nginx:1.29-alpine
COPY --from=build /app/packages/web/dist /usr/share/nginx/html
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
# Where /llm/v1 goes, e.g. http://pnm:8000; empty: the page has no LLM server (404).
ENV LLM_UPSTREAM=""
EXPOSE 8080
