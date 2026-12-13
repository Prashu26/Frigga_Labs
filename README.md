# PulseWatch

PulseWatch is a full-stack API and endpoint uptime monitor for indie developers and small teams. It probes HTTP(S) endpoints on a schedule, records check history, transitions monitors through `UP`, `DEGRADED`, and `DOWN`, and opens or auto-resolves incidents. The React dashboard exposes live uptime, latency trends, check logs, and incident timelines without requiring a full observability platform.

**Demo account:** `demo@pulswatch.app` / `Demo1234!`

**Stack:** React 19 + Vite 8 + Tailwind CSS 4 · Express 5 + Mongoose 9 + MongoDB 7 · Vitest

**Contents**

1. [Project Name and Description](#1-project-name-and-description)
2. [Features and Functionality](#2-features-and-functionality)
3. [Technologies Used](#3-technologies-used)
4. [Application Architecture](#4-application-architecture)
5. [Setup and Installation Instructions](#5-setup-and-installation-instructions)
6. [Instructions to Run the Application](#6-instructions-to-run-the-application)
7. [Screenshots / Short Demonstration](#7-screenshots--short-demonstration)
8. [AI Development Experience (Using Code0)](#8-ai-development-experience-using-code0)
9. [Specific Tasks Completed with Code0 (3–5 Tasks)](#9-specific-tasks-completed-with-code0-35-tasks)

---

## 1. Project Name and Description

**PulseWatch — API & Endpoint Uptime Monitor (Mini Observability Tool).**

Small teams often learn that a production API, cron webhook, or staging service is down only after users report it. Enterprise observability suites solve the problem, but they are expensive to configure for a handful of endpoints. PulseWatch occupies the practical middle ground: a focused MERN application that checks endpoints on a schedule, preserves a short history, and turns repeated failures into incidents that can be reviewed and resolved.

Each monitor stores its own HTTP method, URL, expected status, timeout, latency threshold, check interval, and failure threshold. A background scheduler runs due checks with bounded concurrency, and every probe result is stored in MongoDB. The dashboard then answers the operational questions that matter first: which endpoints are healthy, which are slow, which are down, how long an outage has lasted, and what failed.

The application is deliberately production-clean rather than a demo shell: strict backend layering, Zod validation for every request input, centralized error envelopes, JWT authentication, SSRF protection, MongoDB TTL and compound indexes, idempotent seed data, Docker deployment, and automated tests all exist in the repository.

## 2. Features and Functionality

### Core workflows

- **Account access** — register or sign in with email and password. Passwords are hashed with bcrypt (12 rounds), sessions use signed JWTs, and protected routes restore the session on reload. A one-click demo button signs in with the seeded credentials.
- **Monitor management** — create, edit, pause, resume, and delete monitors. URL changes are screened by the SSRF guard, and every request is validated before a controller runs.
- **Scheduled probing** — intervals of 30 seconds, 1 minute, or 5 minutes. The scheduler selects due monitors in batches, never overlaps ticks, and uses the configured concurrency limit.
- **Manual checks** — “Check now” runs a probe immediately. A per-monitor in-flight lock returns `409 CHECK_IN_PROGRESS` instead of doubling up on the same target.
- **Dashboard** — KPI cards for monitor count, 24-hour uptime, average response time, and active incidents; a monitor overview with status, latency, and uptime; and an active-incident panel. The dashboard refreshes every 15 seconds, pauses while the tab is hidden, and keeps the last good snapshot if a refresh fails.
- **Monitor detail** — windowed 24-hour and 7-day uptime metrics, a Recharts response-time chart, configuration summary, recent checks, and incident history.
- **Incident workflows** — filter `OPEN` and `RESOLVED` incidents, inspect duration and root cause, and resolve an incident manually.
- **Error visibility** — a normalized client error type surfaces backend codes, messages, and field-level details. Forms map server `details[].field` entries back to the invalid input, and the dashboard shows a persistent retry banner when live refresh fails.

### State machine behavior

| Probe result | `consecutiveFailures` | Monitor state | Incident behavior |
| --- | --- | --- | --- |
| Status matches expected and latency is within threshold | Reset to `0` | `UP` | Auto-resolve any open incident |
| Status matches expected but latency exceeds threshold | Reset to `0` | `DEGRADED` | Auto-resolve any open incident |
| Network, timeout, DNS, TLS, or HTTP-status failure below threshold | Increment | Keeps the previous state | No new incident |
| Failure reaches `failureThreshold` | Increment | `DOWN` | Open an incident only on the transition into `DOWN` |
| More failures while already `DOWN` | Increment | `DOWN` | Increment the existing open incident’s failed-check count |
| Manual resolution while still failing | Increment | `DOWN` | Do not recreate the incident until the monitor recovers and fails again |

`PENDING` is the initial state before the first probe. The transition-only incident rule is intentional: manually resolving an incident must not be undone by the next scheduled failure while the endpoint is still down. A MongoDB partial unique index named `one_open_incident_per_monitor` enforces at most one open incident per monitor even when a scheduled probe and a manual check race.

### Built-in mock endpoints and demo mode

The demo seed creates a user and four monitors that target the API’s own mock routes. This makes state transitions reproducible locally without relying on flaky external services.

| Endpoint | Behavior | Purpose |
| --- | --- | --- |
| `GET /api/mock/healthy` | Immediate `200` | Shows an `UP` monitor |
| `GET /api/mock/slow` | `200` after a 1500 ms delay | Shows a `DEGRADED` monitor with a 1 s threshold |
| `GET /api/mock/flaky` | `200`, except every third request returns `500` | Produces intermittent failures |
| `GET /api/mock/down` | `503` | Produces repeated failures and an open incident |

The seed is idempotent by demo email and monitor name. Demo monitors require `ALLOW_PRIVATE_URLS=true` because they target loopback addresses. The demo login button appears when `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` are present at client build time.

## 3. Technologies Used

| Category | Technologies | Role |
| --- | --- | --- |
| **Frontend** | React 19.3, Vite 8.4, React Router 7.18, Tailwind CSS 4.3, Recharts 3.11, Lucide React 1.91, Axios 1.22 | SPA routing, dashboard and detail UI, charts, icons, centralized API client |
| **Backend** | Node.js (`^20.19.0 || >=22.12.0`), Express 5.3, Zod 4.6, Axios 1.22, JWT (`jsonwebtoken` 9.0), bcryptjs 3.0, Helmet 8.3, CORS, express-rate-limit, Pino 10 | ES Module API, validation, JWT auth, guarded probing, security headers, structured logs |
| **Database** | MongoDB 7.0, Mongoose 9.13 | Users, monitors, check logs, incidents, TTL retention, compound and partial indexes |
| **Testing** | Vitest 4.1, Supertest 7.3, mongodb-memory-server 12, Testing Library React 16, `@testing-library/user-event` 14, jsdom 27 | Server API/integration tests and client component tests |
| **DevOps** | Docker, Docker Compose, Nginx 1.27 Alpine, Node 22 Alpine, MongoDB 7 image | Multi-stage images, same-origin `/api` proxying, health checks, persistent Mongo volume |

## 4. Application Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser"]
    UI["React 19 SPA<br/>Dashboard · Monitors · Detail · Incidents"]
  end

  subgraph Edge["Production edge"]
    NG["Nginx<br/>static assets + /api proxy"]
  end

  subgraph API["Express API"]
    MW["Helmet · CORS · rate limit<br/>JWT auth · Zod validation"]
    RT["Routes"]
    CT["Controllers"]
    SV["Services"]
    MW --> RT --> CT --> SV
  end

  subgraph Worker["Background worker"]
    SCH["MonitorScheduler<br/>batch 50 · non-overlapping ticks"]
    PR["Probe service<br/>SSRF guard · timeout · classification"]
    SCH --> PR
  end

  DB[("MongoDB 7<br/>users · monitors<br/>checklogs · incidents")]
  TARGETS["Monitored HTTP(S) targets<br/>external services or built-in mocks<br/>healthy · slow · flaky · down"]

  UI -->|"fetch /api"| NG
  NG -->|"proxy /api"| RT
  SV --> DB
  PR -->|"guarded GET / HEAD / POST"| TARGETS
  PR --> DB
  SCH --> DB
  UI -.->|"dev only: Vite proxy"| RT
```

### Request and probe flow

The browser calls `/api` through Nginx in production or through Vite’s dev proxy locally. Express applies Helmet, CORS, compression, JSON limits, and request logging globally. Route-level middleware then enforces bearer authentication, runs Zod validation, and passes only parsed values to a controller.

Controllers are thin HTTP adapters. They call services, which own business rules and persistence. The backend therefore follows the required **`routes -> controllers -> services -> models`** separation:

```text
server/src/
├── routes/        auth, monitors, incidents, health, mock
├── middlewares/   authentication, validation, error handling, rate limiting
├── controllers/   request/response adapters
├── services/      auth, monitor, probe, incident, analytics
├── models/        User, Monitor, CheckLog, Incident
├── validators/    Zod schemas for bodies, queries, and params
├── workers/       non-overlapping MonitorScheduler
└── scripts/       idempotent demo seed
```

`MonitorScheduler` finds unpaused monitors whose `nextCheckAt` is due, probes them with bounded concurrency, and schedules the next timer only after the current tick settles. `probeMonitor` also holds an in-process set of active monitor IDs, so a manual check and a scheduler tick cannot probe the same monitor concurrently. The scheduler never starts when `NODE_ENV=test`.

Before a request is sent, the SSRF guard allows only `http:` and `https:`, rejects embedded credentials, resolves hostnames, and blocks loopback, link-local, RFC1918 private, carrier-grade NAT, and IPv6 unique-local addresses unless `ALLOW_PRIVATE_URLS=true`. A connection-time guarded DNS lookup mitigates rebinding between validation and connect, and redirects are disabled.

### MongoDB schema and index rationale

| Collection | Important fields | Index / retention |
| --- | --- | --- |
| `users` | `name`, unique `email`, `passwordHash` | Unique email index; `passwordHash` is excluded from serialization |
| `monitors` | `userId`, `url`, method/schedule settings, `currentStatus`, `consecutiveFailures`, `nextCheckAt` | `userId` and `nextCheckAt` indexes support owner-scoped lists and due-monitor scheduling |
| `checklogs` | `monitorId`, `status`, `httpStatus`, `responseTimeMs`, `checkedAt` | Compound `{ monitorId: 1, checkedAt: -1 }` serves newest-first charts and detail queries; TTL on `checkedAt` deletes logs after 7 days (`604800` seconds) |
| `incidents` | `monitorId`, `userId`, `status`, `startedAt`, `resolvedAt`, `durationSec`, `rootCause` | Compound history and user-filter indexes; partial unique `{ monitorId: 1, status: 1 }` where `status: "OPEN"` enforces one open incident per monitor |

The compound check-log index is the key performance decision: every monitor detail, chart bucket, and recent-check query filters by `monitorId` and sorts by `checkedAt`. Its leading `monitorId` prefix also serves monitor-only lookups, so a redundant single-field index is unnecessary. The TTL index keeps the database bounded without an application cleanup job. The partial unique incident index closes the race between scheduled and manual probes while still allowing any number of resolved incidents.

### REST API summary

All routes are mounted under `/api`. Except for auth, health, and mock routes, requests require `Authorization: Bearer <jwt>`. Successful responses use `{ "success": true, "data": ... }`; failures use `{ "success": false, "error": { "code", "message", "details" } }`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Create an account; returns `201` with a JWT and user. Rate limited to 50 attempts per 15 minutes. |
| `POST` | `/auth/login` | Public | Authenticate and return a JWT and user. Rate limited with registration. |
| `GET` | `/auth/me` | Bearer | Return the current user profile. |
| `GET` | `/health` | Public | Return `200` when MongoDB is connected; otherwise `503` with `status: "degraded"`. |
| `GET` | `/monitors` | Bearer | List monitors with 24-hour metrics. Query: `search`, `status`, `limit` (1–200, default 100). |
| `GET` | `/monitors/summary` | Bearer | Dashboard aggregate: total monitors, status counts, active incidents, 24-hour uptime/latency/check totals, and generation time. |
| `POST` | `/monitors` | Bearer | Create a monitor; returns `201`. |
| `GET` | `/monitors/:monitorId` | Bearer | Return `monitor`, windowed `metrics` (`last24h`, `last7d`, `lastCheck`), and `openIncident`. |
| `PATCH` | `/monitors/:monitorId` | Bearer | Update one or more monitor fields; an empty payload is rejected. |
| `DELETE` | `/monitors/:monitorId` | Bearer | Delete a monitor and its check logs and incidents. |
| `POST` | `/monitors/:monitorId/check` | Bearer | Run a probe immediately; `409` if a check is already in progress. |
| `POST` | `/monitors/:monitorId/pause` | Bearer | Pause scheduling and clear the next check time. |
| `POST` | `/monitors/:monitorId/resume` | Bearer | Resume scheduling and make the monitor immediately due. |
| `GET` | `/monitors/:monitorId/checks` | Bearer | Check history. Query range `24h` or `7d` (default `24h`); `limit` 1–200 (default 50). Returns `{ range, series, logs }`. |
| `GET` | `/incidents` | Bearer | Paginated incidents. Query status `OPEN` or `RESOLVED`, `monitorId`, `page` (default 1), `limit` (1–100, default 20). |
| `GET` | `/incidents/:incidentId` | Bearer | Return incident detail with its monitor summary. |
| `POST` | `/incidents/:incidentId/resolve` | Bearer | Resolve an incident; resolving an already resolved incident is idempotent. |
| `GET` | `/mock/healthy` | Public | Demo target returning `200` immediately. |
| `GET` | `/mock/slow` | Public | Demo target returning `200` after 1500 ms. |
| `GET` | `/mock/down` | Public | Demo target returning `503`. |
| `GET` | `/mock/flaky` | Public | Demo target returning `500` on every third request. |

**Monitor request body.**

```json
{
  "name": "Production API",
  "url": "https://api.example.com/health",
  "method": "GET",
  "expectedStatus": 200,
  "timeoutMs": 5000,
  "latencyThresholdMs": 1000,
  "intervalSec": 60,
  "failureThreshold": 2,
  "isPaused": false
}
```

| Field | Rules |
| --- | --- |
| `name` | 2–100 characters, trimmed |
| `url` | Absolute HTTP(S) URL, maximum 2048 characters; SSRF screening applies on create and update |
| `method` | `GET`, `HEAD`, or `POST` |
| `expectedStatus` | Integer 100–599 |
| `timeoutMs` | Integer 500–15000 |
| `latencyThresholdMs` | Integer 1–60000; slower responses are `DEGRADED` |
| `intervalSec` | `30`, `60`, or `300` |
| `failureThreshold` | Integer 1–10 |
| `isPaused` | Boolean; paused monitors are skipped by the scheduler |

Common error codes include `VALIDATION_ERROR`, `AUTH_REQUIRED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `EMAIL_IN_USE`, `INVALID_CREDENTIALS`, `MONITOR_NOT_FOUND`, `INCIDENT_NOT_FOUND`, `CHECK_IN_PROGRESS`, `UNSAFE_URL`, `URL_UNRESOLVABLE`, `TOO_MANY_REQUESTS`, `NOT_FOUND`, and `INTERNAL_ERROR`.

## 5. Setup and Installation Instructions

### Prerequisites

- Node.js `^20.19.0 || >=22.12.0` and npm
- MongoDB 7 running locally, or Docker with Compose
- OpenSSL for generating a JWT secret (recommended)

Verify the active runtime with `node -v` before installing. Node 18 is not supported: Vitest 4 imports `util.styleText`, so the test runner fails at startup on Node 18 even though the application code itself is Node 20 compatible. If you use `nvm`, run `nvm use 20` (or `nvm use 22`) in the project directory first.

### Clone the repository

```bash
git clone <your-repository-url> PulseWatch
cd PulseWatch
```

If you received the project as an archive, extract it and open a terminal in the `PulseWatch/` directory instead.

### Environment configuration

Create local environment files from the committed examples:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Generate a JWT secret and place it in `server/.env`:

```bash
openssl rand -hex 32
```

Keep `ALLOW_PRIVATE_URLS=true` for the demo seed. Set it to `false` when deploying with untrusted users who should not be able to probe internal networks.

Server variables are validated by `server/src/config/env.js`; invalid or missing required values stop startup with a field-by-field error list.

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, or `production`. The scheduler never starts in `test`. |
| `PORT` | `5000` | API listen port. |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/pulswatch` | Must start with `mongodb://` or `mongodb+srv://`. |
| `JWT_SECRET` | required | Minimum 32 characters. |
| `JWT_EXPIRES_IN` | `7d` | Format such as `15m`, `12h`, or `7d`. |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated HTTP(S) origins without paths. |
| `ALLOW_PRIVATE_URLS` | `false` | Enables loopback/private/link-local probes. Required by the demo seed. |
| `TRUST_PROXY` | `false` | `false`, `true`, or a trusted hop count from 1 to 10. Docker Compose uses `1`. |
| `PROBE_CONCURRENCY` | `5` | Parallel probes per scheduler tick, 1–20. |
| `SCHEDULER_TICK_MS` | `5000` | Scheduler polling cadence, 1000–60000 ms. |
| `LOG_LEVEL` | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, or `silent`. |
| `SEED_DEMO_NAME` | `Demo User` | Demo account name. |
| `SEED_DEMO_EMAIL` | `demo@pulswatch.app` | Demo account email. |
| `SEED_DEMO_PASSWORD` | `Demo1234!` | Demo account password (8–128 characters). |

Client variables are read by `client/src/config/env.js`:

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | API base URL baked into the client build. |
| `VITE_DEMO_NAME` | `Demo User` | Demo shortcut name. |
| `VITE_DEMO_EMAIL` | empty | Set to show the demo login shortcut. |
| `VITE_DEMO_PASSWORD` | empty | Set to show the demo login shortcut. |

Docker Compose reads the root `.env` file:

| Variable | Default | Notes |
| --- | --- | --- |
| `JWT_SECRET` | required | Must be supplied in `.env` before Compose starts. |
| `JWT_EXPIRES_IN` | `7d` | Passed to the API container. |
| `CORS_ORIGINS` | localhost origins | Browser origins allowed to call the API directly. |
| `ALLOW_PRIVATE_URLS` | `true` in the example | Keep `true` for seeded mock targets; disable for untrusted deployments. |
| `TRUST_PROXY` | `1` | One Nginx hop in front of Express. |
| `PROBE_CONCURRENCY` | `5` | Probe concurrency per API process. |
| `SCHEDULER_TICK_MS` | `5000` | Scheduler tick cadence. |
| `LOG_LEVEL` | `info` | API log level. |
| `SEED_DEMO_*` | demo defaults | Shared by the seed and client build args. |
| `API_HOST_PORT` | `5000` | Host port mapped to the API container. |
| `CLIENT_HOST_PORT` | `5173` | Host port mapped to the client container. |

### Install dependencies

Local development installs the root, server, and client dependencies:

```bash
npm run install:all
```

Docker installation builds the production images:

```bash
cp .env.example .env
# edit .env and set JWT_SECRET
docker compose build
```

The API image installs production dependencies only. The client image installs build dependencies, runs `vite build`, and copies the output into Nginx.

## 6. Instructions to Run the Application

### Run locally

Start MongoDB first, either through an existing service or Docker:

```bash
docker run --name pulswatch-mongo -p 27017:27017 -d mongo:7.0
```

Seed the demo account and monitors:

```bash
npm run seed
```

Run the API and Vite client together:

```bash
npm run dev
```

Open:

- App: <http://localhost:5173>
- API health: <http://localhost:5000/api/health>
- Demo login: `demo@pulswatch.app` / `Demo1234!`

Individual development servers are available with `npm run dev:server` and `npm run dev:client`. The Vite dev server proxies `/api` to `http://127.0.0.1:5000`.

### Run with Docker Compose

```bash
cp .env.example .env
# edit .env and set a real JWT_SECRET
docker compose up --build -d
docker compose exec api node src/scripts/seed.js
```

Open <http://localhost:5173> and use the demo login. The client is built with the `SEED_DEMO_*` values from `.env`, so the demo shortcut matches the seeded account. Rebuild the client if those values change.

Stop the stack with `docker compose down`. Add `-v` to remove the MongoDB volume and reset all data.

### Run the test suites

```bash
# Full suite: 40 server tests + 23 client tests
npm test

# Workspace-specific
npm run test:server
npm run test:client

# Coverage
npm --prefix server run test:coverage
npm --prefix client run test:coverage
```

The server tests start an in-memory MongoDB and a loopback HTTP probe target. They cover SSRF rules, Zod validation envelopes, `UP -> DEGRADED -> DOWN` transitions, threshold-only incident opening, auto-resolution, timeout classification, overlapping checks, and manual-resolution behavior. Client tests cover formatting, API error normalization, error rendering, login errors, and the monitor form’s payload, pending state, and server field errors.

### Build and verify

```bash
npm run build
```

The production build emits a main bundle of roughly 388 kB (about 123 kB gzip) and a lazy-loaded monitor-detail chunk of roughly 430 kB (about 122 kB gzip).

### Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run API and client concurrently. |
| `npm run dev:server` | Run only the API with Node watch mode. |
| `npm run dev:client` | Run only the Vite client. |
| `npm run seed` | Create or update the demo user and monitors. |
| `npm run build` | Build the production client. |
| `npm start` | Start the API in production mode. |
| `npm test` | Run both test suites. |
| `npm run docker:up` / `npm run docker:down` | Start or stop Docker Compose. |

## 7. Screenshots / Short Demonstration

Screenshots were captured from the Docker Compose deployment with the seeded demo account.

### Dashboard

![PulseWatch dashboard with summary cards, monitor health, and active incidents](./docs/screenshots/dashboard.png)

*KPI cards, 15-second auto-refresh status, monitor overview, and the open incident panel.*

### Monitor Detail Chart

![Monitor detail page with uptime metrics and response-time chart](./docs/screenshots/monitor-detail.png)

*24-hour metrics, Recharts response-time chart, configuration summary, recent checks, and incident history.*

### Create Monitor Modal

![Create monitor modal with endpoint, schedule, timeout, and failure settings](./docs/screenshots/create-monitor-modal.png)

*Create/edit form with method, interval, expected status, timeout, latency threshold, and failure threshold.*

### Incidents View

![Incidents page with an open incident and manual resolve action](./docs/screenshots/incidents.png)

*Filterable incident log showing duration, affected monitor, root cause, failed-check count, and resolve action.*

### Demo video / GIF

A 60–90 second walkthrough recording is not committed yet. The placeholder link below documents the intended capture and where to add the final asset:

**[60–90s demo video/GIF placeholder](./docs/screenshots/README.md#demo-video--gif-placeholder)**

## 8. AI Development Experience (Using Code0)

Code0 was used as a structured implementation collaborator, not as a single “generate the whole app” prompt. The build was split into five explicit phases: scaffold and data layer, backend APIs and probe engine, React frontend, automated tests, and documentation/deployment verification. Each phase ended with a suggested conventional commit message and a short walkthrough of the decisions so the code could be reviewed rather than accepted blindly.

The prompting strategy was constraint-first. The master requirements fixed the stack, model fields, state machine, scheduler behavior, SSRF rules, error envelope, and test expectations before implementation began. That made generated code easier to evaluate: a service either respected the `routes -> controllers -> services -> models` boundary or it did not; the scheduler either prevented overlap or it did not. Code0 was asked to work within those constraints rather than invent new architecture mid-build.

Review was continuous. After each phase I inspected the generated files, ran the server and client, exercised real workflows in the browser, and used failing tests to drive corrections. The most important manual refinements were:

- **Pinning dependencies to the local Node runtime.** Helmet 9 and `@testing-library/jest-dom` 6.10 require Node 22, while the local environment runs Node 20.20.2. The compatible versions were pinned instead of weakening the engine requirement.
- **Making incident creation transition-only.** The initial probe path could recreate an incident after a manual resolve while the monitor was still failing. The condition was changed to open only when the monitor transitions into `DOWN`, with tests covering the behavior.
- **Fixing the detail-metrics contract.** Monitor list metrics are flat (`uptimePct`, `avgResponseTimeMs`, `lastCheck`), while detail metrics are windowed (`last24h`, `last7d`, `lastCheck`). The UI was corrected to use each shape deliberately.
- **Tightening session restoration.** A transient network error during boot must not delete a valid token; only a real `401` clears the session.
- **Debugging generated tests.** One URL fixture was accepted by Node even though it was intended to be malformed, a form-test prop override replaced the mock incorrectly, and an auth submit selector matched the password-visibility button. Each failure was diagnosed and fixed.

Verification was not limited to unit tests. The client was exercised end-to-end against the real API: demo login, dashboard refresh at 15-second intervals, monitor create/edit/pause/resume/check-now/delete, detail chart and check history, incident resolution, validation errors, and the persistent refresh-error banner with retry recovery. The final test run passed 63 tests across 8 files, the production client build succeeded, and the Docker Compose stack built and reported healthy API and client containers.

## 9. Specific Tasks Completed with Code0 (3–5 Tasks)

### 1. Scaffolded the monorepo, environment validation, and deployment baseline

**Code0 contribution:** Created the independent `server/` and `client/` packages, ES Module entrypoints, Zod environment schema in `server/src/config/env.js`, Pino logger, MongoDB connector in `server/src/config/db.js`, the four Mongoose models, Dockerfiles, `docker-compose.yml`, `.env.example` files, and `docs/screenshots/.gitkeep`.

**Manual review/refinement:** Checked the model defaults and index strategy, confirmed the partial unique incident index and check-log TTL, verified environment failure messages, and pinned Helmet and jest-dom versions for Node 20 compatibility. Ran the stack under Docker Compose and confirmed the API, client, and MongoDB health checks.

### 2. Implemented authentication and the validated API contract

**Code0 contribution:** Wrote the JWT/bcrypt flow in `server/src/services/auth.service.js`, `server/src/utils/jwt.js`, auth middleware, rate limiting, Zod schemas, thin controllers, the route tree under `server/src/routes/`, and the centralized error middleware in `server/src/middlewares/error.middleware.js`.

**Manual review/refinement:** Confirmed the uniform `{ success: false, error: { code, message, details } }` envelope, checked field-level Zod details for bodies/queries/params, verified `401` handling and token expiry, and ensured the client clears a session only on a real `401`, not on a transient network failure.

### 3. Built the probe engine, state machine, and non-overlapping scheduler

**Code0 contribution:** Implemented `server/src/services/probe.service.js`, `server/src/services/incident.service.js`, `server/src/workers/scheduler.js`, the SSRF guard in `server/src/utils/ssrfGuard.js`, the mock targets, and the seed script.

**Manual review/refinement:** Changed incident opening to occur only on the transition into `DOWN`, so a manually resolved incident is not recreated on the next failure. Verified timeout and DNS error classification, connection-time guarded DNS lookup, bounded probe concurrency, scheduler overlap prevention, and the `NODE_ENV=test` startup guard with real integration tests.

### 4. Built the React dashboard, monitor workflows, and incident UI

**Code0 contribution:** Created `client/src/lib/api.js` and the modular API modules, `AuthContext`, protected/public route guards, the 15-second polling hooks, reusable Tailwind UI primitives, the dashboard, monitors list, monitor detail with Recharts, incidents page, and the create/edit modal.

**Manual review/refinement:** Corrected the flat-versus-windowed metrics shapes, implemented the persistent dashboard refresh-error banner with retry recovery, verified the non-overlapping polling behavior, checked accessibility labels and modal focus handling, and exercised every workflow in the browser against the real API.

### 5. Added automated tests, production serving, and documentation

**Code0 contribution:** Wrote the Vitest suites in `server/src/utils/ssrfGuard.test.js`, `server/src/middlewares/validation.test.js`, `server/src/services/probe.service.test.js`, `client/src/components/monitors/MonitorFormModal.test.jsx`, and `client/src/pages/AuthPage.test.jsx`; configured `client/nginx.conf` for SPA fallback and `/api` proxying; and drafted this README.

**Manual review/refinement:** Fixed the malformed-URL fixture, form-test prop override, and auth-button selector failures; ran the full suite to 63 passing tests; verified the production build; checked Docker Compose health; captured the README screenshots from the running deployment; and reviewed every documented command and limitation against the actual code.

### Known Limitations & Future Improvements

- **Single-process scheduler and rate limiter.** The scheduler lock and `express-rate-limit` store are in memory. Multiple API replicas can duplicate scheduled probes and rate-limit counters. A production scale-out should move scheduling to BullMQ/Redis or a distributed lock and use a shared rate-limit store.
- **No alert delivery.** Incidents are visible only in the dashboard and API. Email, webhook, Slack, and pager integrations are a natural next step.
- **Basic JWT lifecycle.** There is no refresh-token rotation, revocation list, password reset, email verification, MFA, or role model. Tokens are stored in browser `localStorage`.
- **Limited probe options.** Probes support only `GET`, `HEAD`, and `POST` with no custom headers, request bodies, or monitor authentication. Redirects are intentionally disabled, so `3xx` responses count as unexpected statuses.
- **Fixed retention.** Check logs expire after 7 days through a TTL index. Retention is not configurable and there is no archival store for long-term trend analysis.
- **Single-node MongoDB assumption.** The app uses `autoIndex` and a single MongoDB deployment. Larger deployments should introduce explicit index migrations and a replica-set strategy.
- **No TLS or CI pipeline.** Docker Compose serves HTTP on port 80; a production deployment needs TLS termination. Tests are run through npm scripts rather than a committed CI workflow.
- **Polling rather than streaming.** The dashboard refreshes every 15 seconds and pauses while the tab is hidden. WebSocket or server-sent-event updates would improve perceived real-time behavior.

---

MIT licensed. See [LICENSE](./LICENSE).
