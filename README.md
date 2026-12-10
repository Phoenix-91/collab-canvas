# CollabCanvas

**Make room for better ideas.** A Next.js App Router whiteboard with a separate Express API, MongoDB persistence, and Socket.IO collaboration.

## Architecture

![CollabCanvas architecture diagram](public/archi.png)

[View the full-size architecture diagram](public/archi.png).

## Project structure

All application source lives under `src/`. The repository has one root package; there are no nested client or backend packages.

```text
CollabCanvas/
+-- src/
|   +-- app/                    # Next.js pages, layouts, and route states
|   +-- components/             # UI grouped by feature
|   +-- hooks/                  # React hooks
|   +-- lib/                    # Browser API client and template helpers
|   +-- store/                  # Zustand client state
|   +-- types/                  # Shared canvas contracts
|   +-- server/                 # HTTP backend
|   |   +-- index.ts            # Startup and shutdown
|   |   +-- app.ts              # Express app composition
|   |   +-- config/             # Environment and upload paths
|   |   +-- routes/             # Auth, users, boards, comments, uploads
|   |   +-- middleware/         # Authentication, security, errors
|   |   +-- models/             # Mongoose schemas
|   |   +-- services/           # Sessions, permissions, board operations
|   |   +-- lib/                # HTTP helpers
|   |   +-- validation.ts       # Input schemas
|   +-- websocket/              # Socket.IO authentication and event handlers
+-- public/                     # Static assets
+-- scripts/                    # Combined development startup and env setup
+-- tests/server/               # HTTP and socket regression checks
+-- uploads/                    # Runtime uploads (gitignored)
+-- .env.example                # Full application environment template (Atlas)
+-- .env.server.example         # Backend environment template
+-- next.config.mjs
+-- tsconfig.json               # Next.js TypeScript configuration
+-- tsconfig.server.json        # Backend TypeScript configuration
+-- package.json                # One package and one set of commands
+-- package-lock.json
+-- Dockerfile                  # Frontend and backend container images
+-- compose.yaml                # Full stack with persistent volumes
+-- .dockerignore               # Excludes local artifacts and secrets
```

`@/` resolves to `src/`. Shared canvas contracts live in `src/types/canvas.ts`; template helpers live in `src/lib/templates.ts`. Parentheses in route folders organize code without changing the URL. Konva is dynamically imported with `ssr: false` in `src/components/canvas/canvas-loader.tsx`.

Keep route entry points in `src/app`, reusable views in `src/components`, React hooks in `src/hooks`, and client state in `src/store`. Backend code lives in `src/server`, with Socket.IO handlers isolated in `src/websocket` for debugging. One root package manages both processes. Generated `.next/`, `.next-dev/`, `dist/`, and `*.tsbuildinfo` files are build output, not source.

HTTP routes and Socket.IO handlers live in separate modules but share port 4000. Both use the same permission and operation services. `index.ts` only assembles the application and starts/stops its dependencies; importing `app.ts` does not listen on a port or connect to MongoDB.

## Run everything with Docker (recommended for a fresh clone)

Install Docker Desktop (or Docker Engine with Compose), start Docker, clone this repository, and open a terminal in the project root:

```sh
docker compose up
```

Open **http://localhost:3000** once the services are healthy. The first run builds the application images and downloads MongoDB, so it takes longer. No local Node.js, npm install, MongoDB installation, or .env file is required.

- Frontend: http://localhost:3000
- HTTP API and Socket.IO: http://localhost:4000
- MongoDB: internal Compose network only; no database port is exposed to the host.
- Database, uploads, and the automatically generated JWT secret persist in separate named volumes.
- Local .env files, dependencies, builds, and uploads are excluded from Docker build context.

```sh
docker compose up -d          # Run in the background
docker compose logs -f        # Follow service logs
docker compose ps             # Check service health
docker compose down           # Stop/remove containers; preserve saved data
docker compose up --build     # Rebuild after pulling code changes
```

Use `docker compose down -v` only when you intentionally want to delete the database, uploaded files, and stored session secret. These Compose volumes are separate from any older manually created MongoDB container or local uploads folder.

The default setup is for local use at exactly `http://localhost:3000`; ports 3000 and 4000 must be free. Stop any `npm run dev` session before starting Compose. For a hosted domain, update the frontend build argument `NEXT_PUBLIC_SERVER_URL` and backend `CLIENT_URL` together, rebuild, and configure HTTPS/cookies and host networking for that deployment.

`compose.yaml` waits for database and backend health before starting dependent services ([Docker startup order](https://docs.docker.com/compose/how-tos/startup-order/)). The public API URL is supplied during the frontend build because Next.js embeds public environment variables at build time ([Next.js environment variables](https://nextjs.org/docs/15/app/guides/environment-variables)).

## Run locally with npm

Use Node.js 22.19+ or 24 and npm. Run these commands from **CollabCanvas/**:

```sh
npm install
npm run setup
npm run dev
```

`setup` creates `.env` only when missing and generates a random JWT secret. Existing files are preserved. Both Next.js and the backend read `.env`. An existing `.env.local` takes precedence in Next.js: update its `NEXT_PUBLIC_SERVER_URL` too if present. Configure MongoDB before starting the server.

- Client: http://localhost:3000
- API: http://localhost:4000/api/health
- Local demo: http://localhost:3000/demo

The root dev command starts both apps and refuses to start when port 3000 or 4000 is occupied. Stop the previous session before starting a second one. `npm run dev:client` and `npm run dev:server` run the apps separately.

Development writes to `.next-dev/`; production builds write to `.next/`. Keeping these separate prevents a production build from invalidating development JavaScript assets. After the folder migration, hard-refresh any previously open browser tab once.

## MongoDB for npm development

This section applies when running the application through npm. The full Compose setup above already starts its own MongoDB service.

For a new test database:

```sh
docker run -d --name collabcanvas-mongo --publish 127.0.0.1:27017:27017 --mount type=volume,source=collabcanvas-mongo-data,target=/data/db mongo:7
```

For the container already created in this environment:

```sh
docker start collabcanvas-mongo
docker exec collabcanvas-mongo mongosh --quiet --eval "db.adminCommand({ping:1})"
```

Set `MONGODB_URI=mongodb://127.0.0.1:27017/collabcanvas` in `.env`. The named volume persists data across container restarts. Do not remove the volume if you want to keep your boards. This unauthenticated development database is bound to localhost only.

Alternatively, install MongoDB Community locally, or create an Atlas cluster and configure its database user and network access. Place its connection URI in `.env`; never commit it.

## MongoDB Atlas setup

1. Create an Atlas cluster and a **database user** with `readWrite` access to the `collabcanvas` database. This is separate from your Atlas account login.
2. Add your development machine's public IP and your backend host's outbound IP addresses to the project's IP access list. Prefer specific trusted addresses or CIDR ranges.
3. In Atlas, choose **Connect > Drivers > Node.js** and copy the connection string into `MONGODB_URI` in `.env`. Replace the username, password, and cluster hostname placeholders. Percent-encode special characters in credentials, and include `/collabcanvas` before `?` so the app uses the intended database.
4. Run `npm run db:check`. It connects and pings the database without writing application data or printing the URI. Then run `npm run dev`.

The checked-in `.env.example` contains the full configuration; `.env.server.example` contains backend variables only. The local `.env` is ignored by Git and Docker. Never put `MONGODB_URI` or `JWT_SECRET` in a `NEXT_PUBLIC_` variable. Keep the generated JWT secret stable across backend restarts.

If Node fails Atlas DNS lookups while the hostname resolves elsewhere, set `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` in `.env` and restart the backend. This optional process-level override applies to the backend and `db:check`; it does not change OS network settings. Leave it blank on hosts with working DNS or private Atlas endpoints that require internal DNS. The database check reports common parsing, authentication, and DNS failures without printing credentials, and stops after 20 seconds.

See [Atlas connection setup](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) and [connection string syntax](https://www.mongodb.com/docs/manual/reference/connection-string/). Choosing Atlas starts with a separate database; it does not migrate existing local boards or accounts.

The default `docker compose up` still runs the local MongoDB service and uses its own database URI. Use the Node deployment instructions below for Atlas, or explicitly configure the backend container's `MONGODB_URI` with your Atlas secret instead of the local Compose value.

## Formatting and checks

```sh
npm run format
npm run format:check
npm run typecheck
npm test
npm run lint
npm run build
```

Prettier is a development-only formatter added for readable source. It uses two-space indentation, single quotes, semicolons, trailing commas, and a 100-character line width. `.vscode/settings.json` enables format-on-save when the Prettier extension is installed. No runtime dependency is required for formatting.

## API

Successful JSON responses use `{ "data": ... }`. Errors use `{ "error": { "message": "..." } }`. Authentication uses the HTTP-only `cc_session` JWT cookie. Mutating requests must have the configured client Origin. All board endpoints check access on the server.

| Method               | Path under `/api`                 | Purpose                                          |
| -------------------- | --------------------------------- | ------------------------------------------------ |
| GET                  | `/health`                         | Database connection status                       |
| POST                 | `/auth/register`                  | Create account: name, email, password            |
| POST                 | `/auth/login`                     | Sign in: email, password                         |
| POST                 | `/auth/logout`                    | Clear session cookie                             |
| GET                  | `/auth/me`                        | Current user                                     |
| PATCH                | `/users/profile`                  | Name, email, avatar, theme                       |
| PATCH                | `/users/password`                 | Current password and new password                |
| GET / POST           | `/boards`                         | List accessible boards / create board            |
| GET / PATCH / DELETE | `/boards/:id`                     | Read / update metadata / owner-only delete       |
| POST                 | `/boards/:id/duplicate`           | Create a private copy owned by the current user  |
| POST                 | `/boards/:id/favorite`            | Set `{ favorite: boolean }`                      |
| POST                 | `/boards/:id/share`               | Owner-only invitation, role, removal, visibility |
| POST                 | `/boards/:id/operations`          | Version-checked per-object put/delete            |
| GET / POST           | `/boards/:id/comments`            | List / create positioned comments                |
| PATCH / DELETE       | `/boards/:id/comments/:commentId` | Edit, reply, resolve / delete                    |
| POST                 | `/uploads`                        | Multipart `file`, PNG/JPEG/WebP, maximum 8 MiB   |

Sharing accepts `email`, `role: editor|viewer`, `remove`, `visibility: private|link`, and `linkRole: editor|viewer`. Invitations require an existing account. Link visitors also sign in; private boards require membership. Board deletion and sharing are owner-only. Viewers cannot mutate objects, metadata, or comments.

## Collaboration and persistence

Socket.IO authenticates the JWT cookie and uses one room per board. Object operations carry a UUID, an object ID, and an expected `baseVersion`. MongoDB conditional updates compare the object ID and version before modifying it. A stale write is rejected and the latest object is returned. This is optimistic concurrency control, not a CRDT: simultaneous changes to the same object may require the losing user to reapply their edit.

Each completed gesture saves one object operation. Pen and drag interaction stays within Konva while the gesture is active. The UI shows saved only after server acknowledgment. Cursors are throttled and ephemeral. Reconnecting reloads saved board data. Editing is disabled while disconnected; unsaved offline edits are not queued.

Undo/redo history belongs to the current browser session and records only its own acknowledged operations. It checks versions before reverting an object changed by someone else. History is not persisted. Comments notify the board room and refetch their saved records.

The public demo is explicitly local and unsaved. It never presents fake live collaborators. Signed-in boards use MongoDB; the app does not substitute in-memory persistence when MongoDB is unavailable.

## Deployment

**Vercel readiness:** importing this repository as a Next.js project deploys the frontend; it does not deploy `src/server/index.ts` as the API. The existing deployment path is a Vercel frontend plus one persistent Node backend with a durable upload disk and Atlas. Set `NEXT_PUBLIC_SERVER_URL` to that backend before building.

Vercel now supports [WebSockets in Functions](https://vercel.com/docs/functions/websockets), including Socket.IO. Moving this backend entirely to Vercel still requires a function entry point/routing, WebSocket-only client transport, an external Socket.IO adapter and shared rate-limit store, and durable upload storage. Rooms and presence currently live in one process, and the client currently permits polling. Function instances do not share that state, and connections close at the function duration limit. Do not deploy the current backend unchanged and assume collaboration or uploaded images will persist.

Set these values in your hosting provider's environment settings (do not upload `.env` to Git):

| Variable                 | Deployment value                                                |
| ------------------------ | --------------------------------------------------------------- |
| `NEXT_PUBLIC_SERVER_URL` | Public HTTPS API origin, set on the frontend at build time      |
| `MONGODB_URI`            | Completed Atlas URI, set on the backend only                    |
| `JWT_SECRET`             | A private random secret of at least 32 characters, backend only |
| `CLIENT_URL`             | Exact frontend HTTPS origin, without a trailing slash           |
| `PORT`                   | Backend listening port, usually supplied by the host            |
| `COOKIE_SECURE`          | `true` for HTTPS                                                |
| `COOKIE_SAME_SITE`       | `lax` for same-site origins; `none` for cross-site origins      |
| `UPLOAD_DIR`             | Absolute path to the backend's persistent upload disk           |

After configuring the host, run `npm run db:check` in its environment and verify `GET /api/health` reports `data.database` as `connected`. Rebuild the frontend whenever its public API URL changes.

**Vercel client:** import the repository with its root directory set to `CollabCanvas` if that directory is nested in your Git repository. Use Next.js, install with `npm install`, and build the client with `npx next build`. Set `NEXT_PUBLIC_SERVER_URL` to the public API origin. Root `npm run build` also compiles the server and is useful for CI.

**Node server:** deploy to a persistent Node host supporting WebSocket upgrades. Run `npm install`, `npm run build:server`, then `npm run start:server`. Supply the variables in `.env.server.example` through host environment settings. Use MongoDB Atlas or an authenticated persistent database. Configure `CLIENT_URL` to the exact client origin. Set proxy trust appropriately for your host before relying on IP-based limits; the app does not blindly trust forwarded headers.

For cross-site deployments, set `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`, and serve both origins over HTTPS. Browser third-party cookie restrictions can still interfere; same-site app/API subdomains or a correctly configured reverse proxy are preferable. Socket.IO must be proxied as well as HTTP if choosing a same-origin proxy.

Local image uploads live in `uploads/`. This folder must be on a persistent volume for deployment. Files use unguessable capability URLs and are not private object storage. For sensitive production images, add authenticated retrieval or expiring signed URLs and a durable object store, plus upload quotas and orphan cleanup. Do not use an ephemeral serverless filesystem for uploads.

## Security review (2026-12-05)

Reviewed authentication, HTTP origins/CSRF protections, board roles, comments, Socket.IO, upload handling, environment files, dependencies, and deployment configuration. This is a code review with automated regression checks, not a penetration-test certification.

Fixed during review:

- Password changes now atomically increment the account session version, invalidate previous HTTP tokens, disconnect the account's sockets, and issue a fresh cookie to the browser changing the password. Existing accounts default to session version zero. Refresh any open boards after changing a password.
- Sessions accept HS256 only, require an expiration and valid user identifier, and reject deleted accounts. Connected sockets disconnect when their token expires.
- Password validation enforces bcrypt's 72-byte UTF-8 limit; password-change attempts have a per-account limit.
- Socket handlers return generic messages for internal failures and bound board-join frequency/concurrency.
- Uploads have per-account rate limits and multipart part/field limits in addition to the existing file-size, type, and magic-byte checks.
- API responses disable caching; frontend headers block framing and object embeds, restrict base URLs, and disable unnecessary browser permissions. This is a limited CSP, not a nonce-based script CSP.

Validation: npm audit reported zero known advisories across production and development dependencies; TypeScript, ESLint, eight automated tests, and the production build passed. Tests cover HTTP/socket authentication, board permissions, invalid/revoked sessions, password rotation, Unicode password limits, and safe socket errors. Current local database/JWT secrets were absent from tracked files; `.env` and `.env.local` had no entries in the checked Git history. These checks do not establish the security of hosting-provider settings or all possible application behavior.

Remaining release considerations:

- **Uploaded image privacy:** `/uploads` uses public capability URLs, including images on private boards. Anyone who obtains a URL can fetch that image. Use authenticated access or expiring signed object URLs before storing sensitive content. Rate limits do not replace total storage quotas, account-abuse controls, or orphan-file cleanup.
- **Deployment:** use the split frontend/backend setup above, or complete the Vercel backend/storage/shared-state migration first. Configure HTTPS origins, secure cookies, Atlas access rules, and persistent upload storage. Do not use localhost URLs in production frontend builds. Same-site app/API domains avoid third-party-cookie restrictions.
- **Rate limiting:** current counters are process-local. Configure trusted reverse-proxy addresses for the actual backend host; blindly trusting forwarded headers lets clients spoof IPs. Use shared counters before scaling beyond one backend instance.
- **Logout:** clearing the browser cookie does not revoke a copied JWT. Changing the password invalidates previous account tokens; per-session server-side logout revocation is not implemented.
- **Release verification:** test registration, login/logout, two-user collaboration, editor/viewer access, sharing revocation, uploads, password change, and reconnect behavior against the deployed HTTPS origins. No deployed browser penetration test or load test was performed.

## Manual verification and screenshots

Open the landing page, `/register`, `/workspace`, and a board at desktop and mobile widths. Use browser developer tools to emulate 390 × 844 and 1440 × 1000, then capture each viewport. Browser automation was unavailable in the build environment, so screenshots and visual interaction checks were not captured automatically.

For collaboration, create two accounts in separate browser profiles, invite one as editor, and check live edits and cursors. Change that account to viewer and verify edits fail. A third uninvited account must not open a private board. Refresh both clients and restart the API/container to verify persistence. Exercise all templates, PNG/JSON export, dark mode, touch pan/pinch, and the disconnected/save-error states.

## Scope and limitations

- PNG and JSON export are implemented. PDF and minimap are outside this version’s scope.
- Drag positions are persisted at gesture completion; intermediate drag previews are not broadcast.
- No offline operation queue, durable undo history, or multi-process Socket.IO adapter is included. Run one API instance.
- Template and dashboard previews render saved objects as SVG; they are not stored PNG screenshots.
- Browser-level verification is distinct from TypeScript/lint/build and API checks; passing those checks does not establish that every interaction has been visually tested.
