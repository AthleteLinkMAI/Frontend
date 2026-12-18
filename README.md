# AthleteLink Frontend

The frontend is the web application of AthleteLink: a single-page app in Russian, built with React 18, TypeScript, Vite and Tailwind CSS. It covers the landing page, sign-up and sign-in, the feed of games with filters and nearby search, game creation with a Yandex map, the game page with join requests and chat, profiles with ranks and match history, leaderboards, settings, and the admin panel for disputes, reports and users.

## Place in the architecture

See the [architecture diagram](https://gitlab.com/team-anonyms/athelete-link/documentation/-/blob/main/images/project-architecture.png) and the [documentation repository](https://gitlab.com/team-anonyms/athelete-link/documentation).

The frontend talks only to the API gateway: every request goes to `VITE_API_URL` + `/api/v1/...` with the access token in the `Authorization` header and the refresh token in the `jwtRefreshToken` cookie. The gateway routes the requests to the auth, profile, request, game and chat services. Maps come straight from the Yandex Maps JavaScript API.

In production the app is a Docker image with nginx that serves the built files. The host nginx publishes it under `https://<server>/athletelink/` and sends `/athletelink/api/` to the gateway, so the browser sees one origin.

## Run locally

You need Node.js 22 and npm.

1. Start a backend. The simplest is the whole application from the [documentation repository](https://gitlab.com/team-anonyms/athelete-link/documentation#run-the-whole-application-locally); its gateway listens on `localhost:18080` and accepts requests from `localhost` pages.

2. Install the dependencies and create `.env.local`:

   ```sh
   npm ci
   cat > .env.local <<'EOF'
   VITE_API_URL=http://localhost:18080
   VITE_API_KEY_YANDEX_MAP=<your Yandex Maps key>
   EOF
   ```

3. Start the dev server and open http://localhost:8080. Use `localhost`, not `127.0.0.1`: the refresh cookie is tied to the host name.

   ```sh
   npm run dev
   ```

| Variable | Default | Meaning |
|---|---|---|
| `VITE_API_URL` | `https://localhost:8080` | Gateway origin and prefix, without `/api/v1` |
| `VITE_BASE_PATH` | `/` | Sub-path the app is served under, for example `/athletelink/` |
| `VITE_API_KEY_YANDEX_MAP` | none | Yandex Maps JavaScript API key; without it the map block says the map is unavailable |

The variables are read at build time and baked into the bundle, so an image built for one server does not work on another.

Other scripts: `npm run build` (production build into `dist/spa`), `npm run preview`, `npm run typecheck`, `npm run format.fix`.

To check the production image locally:

```sh
docker build --build-arg VITE_API_URL=http://localhost:18080 -t athletelink-frontend .
docker run --rm -p 8079:8080 athletelink-frontend    # http://localhost:8079
```

## CI/CD

[.gitlab-ci.yml](.gitlab-ci.yml) builds the image `kekishev/athlete-link-frontend:latest` in `main` with the `VITE_*` values from GitLab variables and pushes it to Docker Hub. Then `deploy-job` runs automatically: it pulls that image on the server and recreates only the `frontend` container. The jobs need the GitLab variables `DOCKERHUB_LOGIN`, `DOCKERHUB_PASSWORD`, `SSH_REMOTE_HOST`, `SSH_PRIVATE_KEY`, `VITE_API_URL`, `VITE_BASE_PATH` and `VITE_API_KEY_YANDEX_MAP` (see the [documentation repository](https://gitlab.com/team-anonyms/athelete-link/documentation#gitlab-cicd-variables)).
