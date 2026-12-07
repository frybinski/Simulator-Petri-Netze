# Deployment on a server of your own

The web application is static files. `Dockerfile` builds them and serves them with nginx on port 8080 of the
container (`deploy/nginx.conf.template`). Nothing else runs in the container, and it holds no key.

## On the group's server (behind `ingress-nginx`)

1. Get the code and start the container. `deploy/compose.yml` puts it into the network `ingress-nginx_ingress`
   under the name `petri-simulator`:

   ```bash
   git clone <GitLab mirror> petri-simulator && cd petri-simulator
   docker compose -f deploy/compose.yml up -d --build
   ```

2. Route a host name to it: copy `deploy/ingress/simulator.http.conf.template` into
   `/opt/containers/ingress-nginx/nginx/templates/` (the folder `templates`, not `conf.d`), set `server_name` if
   the name shall differ from `simulator.aifb-bis-gpu01.aifb.kit.edu`, and reload the ingress without a restart:

   ```bash
   sudo docker exec ingress-nginx sh -c '/docker-entrypoint.d/20-envsubst-on-templates.sh && nginx -t && nginx -s reload'
   ```

   Like the template of the Petri Net Modeler it admits only the KIT network.

3. Update later with `git pull` and the same `docker compose … up -d --build`.

The copilot's route "Server dieser Seite" calls `/llm/v1/models` and `/llm/v1/chat/completions` on the page's own
host (HANDOVER H154). The ingress template sends `/llm/` straight to the proxy of the Petri Net Modeler
(`pnm:8080`), which holds the key, limits the load and checks the client's address itself. The simulator's
container is not involved.

## Without that ingress

Set `LLM_UPSTREAM` to a proxy that serves `/llm/v1` with the key, e.g.
`LLM_UPSTREAM=http://pnm:8080 docker compose -f deploy/compose.yml up -d --build`; the container's nginx then
passes `/llm/v1` on unchanged. Empty or unset: `/llm/v1` answers 404 and the copilot says that the page has no
server. Not reachable: 502 for `/llm/v1` only. Whatever is in front needs `proxy_buffering off` and
`proxy_read_timeout 300s` for `/llm/`.
