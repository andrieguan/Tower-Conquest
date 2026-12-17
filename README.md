# Bibliopolis Tower Conquest API

Backend API for **Bibliopolis Tower Conquest**, a tactical multiplayer quiz game for the SorSU Bulan Campus library.

**Course:** CS 313 – Software Engineering 1

**Academic Year:** 2026–2027

**Developer:** Guan Andrie G. (`andrieguan`)

**Program/Section:** BSCS 3-2

**Group:** Team 10

This repository contains the backend implementation for the group's Tower-Conquest game concept. Git author metadata is not treated as proof of personal authorship.

## Tech Stack

- Node.js 22 or newer
- Express 5
- PostgreSQL 16 or newer
- Sequelize 6
- Sequelize CLI
- JSON Web Tokens (JWT)
- bcryptjs
- express-validator
- Jest and Supertest

## Setup

Clone the repository and enter the project folder:

```bash
git clone https://github.com/andrieguan/Tower-Conquest.git
cd Tower-Conquest
npm install
```

Copy `.env.example` to `.env`, then configure your own database credentials and secret values.

Create the database, run migrations, seed the demo data, and check the database:

```bash
npm run db:create
npm run db:migrate
npm run db:seed
npm run db:check
```

Start the development server:

```bash
npm run dev
```

The API runs on the port configured by `PORT` (default: `3001`).

## Environment Variables

Configure these values in your `.env` file:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Application environment |
| `PORT` | API server port |
| `DB_HOST` | PostgreSQL host |
| `DB_PORT` | PostgreSQL port |
| `DB_NAME` | Database name |
| `DB_USER` | Database username |
| `DB_PASSWORD` | Database password |
| `DATABASE_URL` | PostgreSQL URL used when configured; production requires the external Render endpoint supplied privately in the Render Dashboard |
| `DB_SSL` | Enables SSL for a URL connection; production requires `true` and refuses connections without certificate and hostname verification |
| `HUB_API_KEY` | Key required by the Library Game Hub for results |
| `JWT_SECRET` | Secret used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | JWT expiration time (default: `1h`) |
| `BCRYPT_ROUNDS` | Password hashing cost |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |

Do not commit your actual `.env` file or production secrets.

## API Endpoints

Base URL: `/api/v1`

### General and Game Information

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Checks API and database health |
| GET | `/game-info` | Returns game information |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Registers a new player account |
| POST | `/auth/login` | Authenticates an account and returns a JWT |
| GET | `/auth/me` | Returns the currently authenticated user's profile |

Protected endpoints require a JWT in the Authorization header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

Public registration creates a `PLAYER` account. Users cannot choose their own role during registration.

### User Administration

These endpoints require an authenticated `ADMIN` account.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/users` | Lists users without exposing password hashes |
| PATCH | `/users/:id/role` | Updates another user's role |

Supported roles are `PLAYER`, `HOST`, and `ADMIN`.

### Question Bank

| Method | Endpoint | Description |
|---|---|---|
| GET | `/questions` | Retrieves preloaded quiz questions |

The Question Bank supports pagination, searching, and sorting.

Examples:

```text
GET /api/v1/questions
GET /api/v1/questions?page=1&limit=5
GET /api/v1/questions?q=language
GET /api/v1/questions?sort=created_at&order=DESC
```

The public question listing includes question text and answer choices. Correct answer indexes are not exposed in the listing response.

Authenticated users can create and manage their own question sets. Only the owner can read or change a set and its questions. A set becomes read-only when a game session is created from it.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/question-sets` | Lists the signed-in user's sets with pagination, search, and sorting |
| POST | `/question-sets` | Creates a set owned by the signed-in user |
| GET | `/question-sets/:id` | Reads a set; add `?include=questions` to include its questions |
| PATCH | `/question-sets/:id` | Updates an unused set |
| DELETE | `/question-sets/:id` | Deletes an unused set |
| GET / POST | `/question-sets/:id/questions` | Lists or adds questions; positions are assigned by the server |
| GET / PATCH / DELETE | `/questions/:id` | Reads, updates, or removes an owned question |
| PUT | `/question-sets/:id/cover` | Uploads one PNG or JPEG cover image up to 1 MB (`cover` form field) |

### Gameplay

Hosts create sessions from their own question sets. Players may join once while a session is waiting. The host starts the game and advances one question at a time. The current-question response includes choice IDs and text, never the correct-answer flag.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/sessions` | Creates a six-digit waiting session from an owned question set (HOST) |
| GET | `/sessions/:code` | Reads session state and seated players |
| PATCH | `/sessions/:code` | Starts/closes a game with `status`, or advances with the next `current_position` (HOST) |
| POST | `/sessions/:code/players` | Joins or rejoins a waiting session |
| GET | `/sessions/:code/question` | Returns the current question and choices without the answer key |
| POST | `/sessions/:code/answers` | Submits `question_id` and `choice_id`; timing and score are server-controlled |
| GET | `/sessions/:code/leaderboard?limit=10` | Returns scores, completion state, and ranks |

Each player can answer each question once. Correct answers score from 1,000 points using the 20-second question timer; wrong and late answers score zero. Answers and score changes are committed together. Equal completed scores share a rank, and the next rank is skipped.

The Week 13 Postman collection is `postman/Tower-Conquest-Week13.postman_collection.json`. It includes the question-set, upload, game, and results flows. Its `baseUrl` collection variable defaults to `http://localhost:3001/api/v1`; request paths append routes such as `/auth/login`. If the API is started on another port, update `baseUrl` in Postman to match. Set the `hubKey` locally before running the results requests; do not save a real key in the collection.

### Library Game Hub Results

| Method | Endpoint | Description |
|---|---|---|
| GET | `/results` | Returns results from finished games |

This endpoint requires the `X-Hub-Key` header:

```http
X-Hub-Key: YOUR_HUB_API_KEY
```

An optional `since` query parameter filters games that ended after the supplied date and time:

```text
GET /api/v1/results?since=2026-10-20T00:00:00Z
```

The response includes:

- `game`
- `developer`
- `generated_at`
- `results`

Invalid `since` values return HTTP 400 with the error code `INVALID_SINCE`.

## Database Tables

The project currently has nine main database tables:

| Table | Purpose |
|---|---|
| `users` | Stores user accounts and authentication information |
| `game_sessions` | Stores game session information and status |
| `players` | Stores player participation, nickname, score, and completion status |
| `leaderboard` | Stores leaderboard records |
| `game_settings` | Stores game configuration settings |
| `questions` | Stores preloaded quiz questions, answer choices, and correct answer indexes |
| `question_sets` | Stores question-set ownership and optional cover image paths |
| `question_choices` | Stores ordered choices and the server-side correct choice flag |
| `player_answers` | Stores each player's one answer per question, elapsed time, and points |

The password migration adds a `password_hash` column to the existing `users` table.

## Results and Player Ranking

The results API returns games whose status is `CLOSED`.

Players marked as completed receive a rank based on their scores. Players with equal scores share the same rank, and the next rank is skipped. Players who are not marked as completed receive a `null` rank.

Gameplay records one answer per player and question, calculates points on the server, and updates completion when a session closes.

## Database and Development Scripts

| Command | Purpose |
|---|---|
| `npm run db:create` | Creates the configured database |
| `npm run db:migrate` | Runs database migrations |
| `npm run db:migrate:status` | Displays migration status |
| `npm run db:migrate:undo` | Reverts the latest migration |
| `npm run db:seed` | Runs all seeders |
| `npm run db:seed:undo` | Reverts all seeders |
| `npm run db:reset` | Wipes the public schema, then migrates and seeds |
| `npm run db:check` | Displays database table row counts |
| `npm test` | Runs automated tests |
| `npm run test:coverage` | Runs automated tests and displays coverage |
| `npm run check` | Runs the project checks |
| `npm run dev` | Starts the development server |
| `npm start` | Starts the API server |

**Warning:** `npm run db:reset` deletes all tables and data in the configured database's `public` schema before rebuilding it. Use it only with a database intended for development or testing. Production use is blocked by the reset script.

## How to run the tests

Install dependencies before running tests:

```bash
npm install
```

Copy `.env.example` to `.env` and use local test-only settings. The configured `DB_NAME` must identify a dedicated database ending in `_test`; test mode also adds `_test` when it is missing. Never point test settings at the development or production database. Keep `.env` local and do not share its secret values.

The database-free Week 14 checks use a separate Jest configuration. They do not run the database setup or connect to a database:

```bash
npm run test:safe
npm run test:coverage:safe
```

The full Jest commands are:

```bash
npm test
npm run test:coverage
```

After a separate, approved Week 14 test database has been prepared with migrations and seed data, run database-backed suites with `npx jest --config jest.week14.integration.config.cjs --runInBand`. This configuration skips the default database-wiping setup and refuses to run unless the selected database name is exactly `tower_conquest_week14_test`. Add `--coverage` to that command for full-suite coverage.

### Week 17 isolated integration tests

The Week 17 database-backed suite uses the separate `jest.week17.integration.config.cjs` configuration. Its setup requires `NODE_ENV=test` and the exact database name `tower_conquest_week17_test`. Before test files load, the guard removes `DATABASE_URL`; a root `beforeAll` query then checks `current_database()` through the same Sequelize instance used by the API tests. A mismatch or connection error stops the suite before test hooks and cases run.

The Week 17 database must be separately approved, confirmed not to exist already, created, and prepared with all migrations and seeders before the integration command is run. If the target database already exists, stop and get approval before proceeding. These commands are for the new Week 17 database only; do not point them at the development database, either Week 14 database, or the Phase 1 database. Never use `npm test`, `npm run test:coverage`, `db:reset`, or `scripts/db-wipe.js` for this suite. The default Jest setup is destructive; the Week 17 config deliberately excludes it.

In Windows PowerShell, set the exact test environment in the current session, then create and prepare the approved, confirmed-absent database:

```powershell
$env:NODE_ENV = 'test'
$env:DB_NAME = 'tower_conquest_week17_test'
npx sequelize-cli db:create --env test
npx sequelize-cli db:migrate --env test
npx sequelize-cli db:seed:all --env test
```

In Command Prompt, use `set` for the current window (do not use `setx`):

```bat
set "NODE_ENV=test"
set "DB_NAME=tower_conquest_week17_test"
npx sequelize-cli db:create --env test
npx sequelize-cli db:migrate --env test
npx sequelize-cli db:seed:all --env test
```

After the database has been prepared, run the integration suite with the same environment values:

```text
npx jest --config jest.week17.integration.config.cjs --runInBand
```

The database connection host and account must remain in local environment configuration; do not place credentials in this README or source control. The database-free `npm run test:safe` command does not run the database-backed Week 17 API suites.

**Database safety:** the default Jest global setup runs `scripts/db-wipe.js` against its configured test database before migrations and seeds. Do not run the full commands unless that target is a dedicated, disposable test database and its use has been explicitly approved. The safe commands above skip that setup and run unit tests plus database-free HTTP tests for middleware and API documentation; they do not run database-backed API suites.

The Jest configuration collects coverage from `src/**/*.js`, excluding `src/server.js`. Use the coverage output from a completed run to report actual coverage; do not rely on an earlier or partial run.

Historical Week 14 baseline (2026-12-16), using its guarded integration configuration and dedicated test database:

- Statements: 83.28%
- Branches: 68.38%
- Functions: 83.59%
- Lines: 87.40%
- Tests: 59 passed across 13 suites

### Week 17 verification evidence

The 2026-12-18 full Jest rerun passed **18 suites and 176 tests** against the isolated `tower_conquest_week17_test` database. Three earlier runs that day exposed a test setup ordering issue in the allowed-origin CORS check; the setup is now fixed. The separate 2026-12-17 coverage run records 91.60% statements, 79.37% branches, 94.41% functions, and 94.42% lines. Newman 4.4.1 passed 67 requests and 68 assertions. Local Swagger checks and six curl-style security checks also passed. The coursework report and supporting evidence are kept separately from this deployment branch.

Manual Postman UI cases and archived screenshots remain outstanding; Newman CLI results are separate evidence and do not replace them. The public Actions history was reviewed: the latest visible `main` run failed, while the latest visible successful run was on `develop`. The Render Blueprint is provided in `render.yaml`; the deployed service URL and hosted smoke-test results will be recorded after deployment.

The project check script is separate:

```bash
npm run check
```

It runs `scripts/ci-check.js` and is not needed for the safe test commands.

## Demo Accounts

The local/test seeders provide these demo accounts:

| School ID | Password | Seeded Role |
|---|---|---|
| `SCH001` | `DemoPlayer123` | PLAYER |
| `SCH002` | `DemoHost123` | HOST |
| `SCH003` | `DemoPlayer123` | PLAYER |

These credentials are for local testing only. Do not use them in production.

## API Documentation

The OpenAPI 3 source is [`src/docs/openapi.yaml`](src/docs/openapi.yaml). Start the local server with `npm run dev`, then open Swagger UI at [`http://localhost:3001/api/v1/docs/`](http://localhost:3001/api/v1/docs/). The raw YAML is served at [`http://localhost:3001/api/v1/docs/openapi.yaml`](http://localhost:3001/api/v1/docs/openapi.yaml). The docs API tests check the UI route, raw document, operation count, security schemes, references, and implemented route mapping.

The generated API reference is `docs/api-reference.md`. Regenerate it from OpenAPI with `npm run docs:api`. The migration-derived data dictionary is `docs/data-dictionary.md`; update its description source at `docs/data-dictionary-descriptions.json` and regenerate with `npm run docs:dictionary`. Both generators inspect local files only and do not connect to a database.

## Deployment preparation

**Deployment status: pending.** No live URL is claimed yet; Render deployment and hosted smoke testing are in progress for the `codex/render-week17` branch.

The checked-in Render Blueprint declares the web service and its PostgreSQL database, then starts the app with `npm run start:render`. That command applies migrations, creates the configured first administrator, then starts the server. It does not run demo seeders. Production requires the **external** Render PostgreSQL URL, entered privately in the web service's Render Dashboard; the Blueprint does not inject the internal URL. The full DNS hostname must remain in the URL so TLS hostname verification can run. Do not commit credentials or a real URL.

Before an approved deployment, configure these values privately in Render:

| Variable | Configuration |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Enter the external Render PostgreSQL URL privately. Keep its DNS hostname intact. On an existing Blueprint, set or replace this value manually in the Dashboard; `sync: false` does not re-prompt during later Blueprint updates. |
| `DB_SSL` | `true` (required). Production TLS verifies the certificate chain and hostname using Node.js's trusted CA store; startup fails if SSL is disabled or URL SSL parameters attempt to weaken/override verification. |
| `JWT_SECRET` | Generate a strong private secret; the Blueprint requests a generated value. |
| `HUB_API_KEY` | Enter the Library Game Hub key privately. |
| `CORS_ORIGINS` | Enter the exact allowed frontend origins, comma-separated. |
| `ADMIN_SCHOOL_ID` | Enter the first administrator's school ID privately. |
| `ADMIN_PASSWORD` | Enter a strong initial administrator password privately. |
| `PORT` | Supplied by the hosting platform; the server reads it from the environment. |

Render may require external database access to be enabled and the service's outbound IP ranges to be allowed by the database IP allowlist. External connections use TLS; this deployment intentionally verifies the certificate chain and hostname. No custom CA is configured. Local development and isolated test configurations continue to use their existing database settings; test mode ignores `DATABASE_URL`.

After an approved deployment, verify `/api/v1/health` reports the database as up, test administrator login with the privately configured credentials, open `/api/v1/docs/`, and exercise the host/player gameplay flow. Do not use demo accounts in production.

## SE1 portfolio

- [Technical specification](docs/technical-spec.md)
- [Development journey](docs/development-journey.md)
- [Data dictionary](docs/data-dictionary.md)
- [API reference](docs/api-reference.md)
- [User guide](docs/user-guide.md)
- [SE2 handoff](docs/se2-handoff.md)

Diagrams: [use case](docs/diagrams/use-case.png), [class](docs/diagrams/class.png), [sequence](docs/diagrams/sequence.png), [activity](docs/diagrams/activity.png), [ERD](docs/diagrams/erd.png), and [architecture](docs/diagrams/architecture.png).

## Project Notes

This repository contains the backend API for Bibliopolis Tower-Conquest. It does not include a player or host frontend. No published release is currently verified.
