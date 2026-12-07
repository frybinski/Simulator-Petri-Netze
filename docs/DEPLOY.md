# Deployment on a server of your own

The web application is static files. `Dockerfile` builds them and serves them with nginx on port 8080 of the
container (`deploy/nginx.conf.template`). Nothing else runs in the container, and it holds no key. The setup
follows the one of the Petri Net Modeler (HANDOVER H160).

```
GitHub (frybinski/Simulator-Petri-Netze)
   │  push mirror, on every push (.github/workflows/mirror.yml)
   ▼
GitLab at KIT: kit/aifb/BIS/infrastruktur/petri-netz-simulator
   │  pipeline (.gitlab-ci.yml) on the instance runners of KIT, image built with kaniko
   ▼
Registry: gitlab.kit.edu:5000/kit/aifb/bis/infrastruktur/petri-netz-simulator:<version>
   │  docker login with a deploy token (read_registry)
   ▼
aifb-bis-gpu01: /opt/containers/petri-simulator (docker compose)
```

## Pipeline

`.gitlab-ci.yml` has three stages. `check` (every branch and tag): `npm ci`, Biome, types, tests one file at a
time. `image-build` (branches): builds the image without publishing it. `image-publish` (tags
`v<major>.<minor>.<patch>`): checks that the tag is the version in `package.json`, then pushes `:<version>`,
`:<version>-<commit>` and `:latest`, and leaves the name in the artifact `image.txt`. It logs in with the job's
own token; no secret is set in GitLab. If Docker Hub limits pulls, set `NODE_IMAGE` and `NGINX_IMAGE` under
Settings › CI/CD › Variables, e.g. to `${CI_DEPENDENCY_PROXY_GROUP_IMAGE_PREFIX}/node:22-slim`.

In the GitLab project: the container registry switched on (Settings › General › Visibility, project features,
permissions) and the instance runners allowed (Settings › CI/CD › Runners).

## Release

1. Raise `version` in `package.json`, then create a release on GitHub with the tag `v<version>` on the default
   branch.
2. The mirror pushes the tag to GitLab at once; under Build › Pipelines wait until `check` and `image-publish` are
   green.
3. On the server, `SIMULATOR_VERSION=<version>` in `.env` (or nothing, for `latest`), then pull and start as below.

## On the group's server

The server holds no source, only a folder for running it:

```bash
sudo mkdir -p /opt/containers/petri-simulator && cd /opt/containers/petri-simulator
for f in compose.yaml smoke-test.sh; do sudo curl -fsSLO "https://raw.githubusercontent.com/frybinski/Simulator-Petri-Netze/refs/heads/<branch>/deploy/$f"; done
sudo chmod +x smoke-test.sh
```

`compose.yaml` names the image. A `.env` next to it may fix a version (`SIMULATOR_VERSION=0.1.0`), else
`latest` is used.

Log in with a deploy token of the project with `read_registry` (Settings › Repository › Deploy tokens). Docker
keeps one login per registry host, and the Petri Net Modeler is logged in to the same host with its own token in
`/root/.docker/config.json`; so keep this login in the folder:

```bash
sudo DOCKER_CONFIG=$PWD/.docker docker login gitlab.kit.edu:5000 -u gitlab+deploy-token-<number>
sudo DOCKER_CONFIG=$PWD/.docker docker compose pull && sudo docker compose up -d
```

(If both projects lie in one group, a deploy token of the group with `read_registry` serves both; then one
login without `DOCKER_CONFIG` is enough.)

The container joins the network `ingress-nginx_ingress` as `petri-simulator`. To route a host name to it, put
`deploy/ingress/simulator.http.conf.template` into `/opt/containers/ingress-nginx/nginx/templates/` (the
folder `templates`, not `conf.d`), set `server_name` if the name shall differ from
`simulator.aifb-bis-gpu01.aifb.kit.edu`, and reload the ingress without a restart:

```bash
sudo curl -fsSL -o /opt/containers/ingress-nginx/nginx/templates/simulator.http.conf.template "https://raw.githubusercontent.com/frybinski/Simulator-Petri-Netze/refs/heads/<branch>/deploy/ingress/simulator.http.conf.template"
sudo docker exec ingress-nginx sh -c '/docker-entrypoint.d/20-envsubst-on-templates.sh && nginx -t && nginx -s reload'
./smoke-test.sh
```

Like the template of the Petri Net Modeler it admits only the KIT network.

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
