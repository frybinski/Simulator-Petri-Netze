# Deployment on a server of your own

The web application is static files. `Dockerfile` builds them and serves them with nginx on port 8080 of the
container; `deploy/nginx.conf.template` is its configuration. Nothing else runs in the container.

## Run it

```bash
git clone <mirror or GitHub URL> simulator && cd simulator
LLM_UPSTREAM=http://<proxy container>:<port> docker compose -f deploy/compose.yml up -d --build
```

Update later with `git pull` and the same `docker compose … up -d --build`.

`deploy/compose.yml` puts the container into the Docker network `ingress-nginx_ingress`, where the ingress and
the other containers of the group's server live. How the ingress routes a host name to a container is set
there, as for the other containers; add the same for port 8080 of this one.

## The copilot (`/llm/v1`)

The copilot's route "Server dieser Seite" calls `/llm/v1/models` and `/llm/v1/chat/completions` on the page's
own origin (HANDOVER H154). nginx passes these on unchanged to `LLM_UPSTREAM`, a proxy that holds the key of the
LLM, for example the one of the Petri Net Modeler (`http://<its container>:<its port>`). The simulator itself
holds no key.

- `LLM_UPSTREAM` empty or unset: `/llm/v1` answers 404 and the copilot says that the page has no server.
- `LLM_UPSTREAM` not reachable: `/llm/v1` answers 502; the rest of the page works.
- The ingress needs `proxy_buffering off` and `proxy_read_timeout 300s` for `/llm/`, as for the Petri Net
  Modeler.
