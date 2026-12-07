# Deployment on a server of your own

The web application is static files. `Dockerfile` builds them and serves them with nginx on port 8080 of the
container (`deploy/nginx.conf.template`). Nothing else runs in the container, and it holds no key.

## How the image gets to the server

`.github/workflows/image.yml` builds the image on every push to the default branch and pushes it to the
container registry of the GitLab project at KIT as `latest`; a tag `v…` is pushed under its own name. Both also
get the short commit as a tag. Set it up once in the repository settings on GitHub (Secrets and variables →
Actions): the variable `GITLAB_IMAGE` (`gitlab.kit.edu:5000/<group>/<project>`), and a deploy token of the
GitLab project with `read_registry` and `write_registry`, its user name as the variable `GITLAB_REGISTRY_USER`
and the token as the secret `GITLAB_REGISTRY_TOKEN`.

## On the group's server

The server holds no source, only a folder for running it, as for the Petri Net Modeler:

```bash
sudo mkdir -p /opt/containers/petri-simulator && cd /opt/containers/petri-simulator
for f in compose.yaml smoke-test.sh; do sudo curl -fsSLO "https://raw.githubusercontent.com/frybinski/Simulator-Petri-Netze/refs/heads/<branch>/deploy/$f"; done
sudo chmod +x smoke-test.sh
echo 'SIMULATOR_IMAGE=gitlab.kit.edu:5000/<group>/<project>' | sudo tee .env
```

Pull with a deploy token that has `read_registry`. Docker keeps one login per registry host, and the Petri Net
Modeler logs in to the same host with its own token; so keep this login in the folder:

```bash
sudo DOCKER_CONFIG=$PWD/.docker docker login gitlab.kit.edu:5000
sudo DOCKER_CONFIG=$PWD/.docker docker compose pull && sudo docker compose up -d
```

The container joins the network `ingress-nginx_ingress` as `petri-simulator`. To route a host name to it, put
`deploy/ingress/simulator.http.conf.template` into `/opt/containers/ingress-nginx/nginx/templates/` (the
folder `templates`, not `conf.d`), set `server_name` if the name shall differ from
`simulator.aifb-bis-gpu01.aifb.kit.edu`, and reload the ingress without a restart:

```bash
sudo curl -fsSL -o /opt/containers/ingress-nginx/nginx/templates/simulator.http.conf.template "https://raw.githubusercontent.com/frybinski/Simulator-Petri-Netze/refs/heads/<branch>/deploy/ingress/simulator.http.conf.template"
sudo docker exec ingress-nginx sh -c '/docker-entrypoint.d/20-envsubst-on-templates.sh && nginx -t && nginx -s reload'
./smoke-test.sh
```

Like the template of the Petri Net Modeler it admits only the KIT network. Update later with the same `pull`
and `up -d`; a fixed version: `SIMULATOR_TAG=v…` in `.env`.

The copilot's route "Server dieser Seite" calls `/llm/v1/models` and `/llm/v1/chat/completions` on the page's own
host (HANDOVER H154). The ingress template sends `/llm/` straight to the proxy of the Petri Net Modeler
(`pnm:8080`), which holds the key, limits the load and checks the client's address itself. The simulator's
container is not involved. `smoke-test.sh` checks the page, its script and `/llm/v1/models`.

## Without that ingress

Set `LLM_UPSTREAM` in `.env` to a proxy that serves `/llm/v1` with the key, e.g. `LLM_UPSTREAM=http://pnm:8080`;
the container's nginx then passes `/llm/v1` on unchanged. Empty or unset: `/llm/v1` answers 404 and the copilot
says that the page has no server. Not reachable: 502 for `/llm/v1` only. Whatever is in front needs
`proxy_buffering off` and `proxy_read_timeout 300s` for `/llm/`. To build the image yourself:
`docker build -t petri-simulator .` and `SIMULATOR_IMAGE=petri-simulator` in `.env`.
