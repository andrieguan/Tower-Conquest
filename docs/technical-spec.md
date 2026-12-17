# Technical Specification

## 1. Purpose and scope

Bibliopolis Tower-Conquest is a backend API for a library-oriented, multiplayer quiz game. It provides account registration and login, authenticated owner-scoped question-set authoring, HOST-only game-session creation and control, timed answer submission and scoring, leaderboards, and a results contract for the Library Game Hub.

The repository contains the REST API and PostgreSQL persistence layer. It does not contain a player, host, or administrator frontend. Hosts advance questions through the API; clients can poll session, question, and leaderboard endpoints. The API documentation is served locally by Swagger UI. Cloud deployment and public release have not occurred.

## 2. Architecture

The Express application is assembled in `src/app.js`; `src/server.js` starts listening. The `/api/v1` router mounts health, documentation, authentication, game information, results, user administration, public questions, owned question sets, and gameplay routes.

| Layer | Responsibility | Examples |
|---|---|---|
| Routes | Connect HTTP method and path to middleware/controller. | `src/routes/sessions.routes.js` |
| Controllers | Translate HTTP inputs into service calls and shape response envelopes. | `src/controllers/sessions.controller.js` |
| Services | Apply validation, ownership, state transitions, scoring, and ranking rules. | `src/services/gameplay.service.js` |
| Repositories | Run Sequelize queries for services. | `src/repositories/gameplay.repository.js` |
| Models | Define Sequelize table attributes and associations. | `src/models/index.js`, `src/models/player-answer.js` |
| Middleware | Apply authentication, role checks, upload parsing, security headers, CORS, and error formatting. | `src/middlewares/current-user.js` |
| Configuration | Load environment values, game metadata, and Sequelize options. | `src/config/env.js`, `src/config/database.js` |
| Persistence | PostgreSQL schema created by ordered Sequelize migrations. | `db/migrations/` |
| External integration | Hub reads closed-game results using `X-Hub-Key`. | `GET /api/v1/results` |

Sequelize transactions protect operations that must be atomic, including answer insertion with score updates, and mutations of owned question sets. Unique database indexes backstop duplicate seating, duplicate player answers, question ordering, and the one-correct-choice rule.

## 3. Data

The schema has nine tables: `users`, `game_sessions`, `leaderboard`, `game_settings`, `players`, `questions`, `question_sets`, `question_choices`, and `player_answers`. The generated [data dictionary](data-dictionary.md) lists all columns, types, defaults, foreign keys, and indexes. Its descriptions are maintained in `data-dictionary-descriptions.json`; `npm run docs:dictionary` replays the migration declarations against an in-memory recorder and does not connect to a database.

Key relational rules enforced in migrations:

- `users.username` is unique; `game_sessions.session_code` is unique.
- A `players` row references a session and user. `(game_id, user_id)` is unique, and either referenced row's deletion cascades to the seat.
- `question_sets.owner_id` references a user with delete restricted. Each question may reference a set; the legacy preload questions keep a nullable set ID.
- A partial unique index enforces `(question_set_id, position)` for set questions. `question_choices` belong to questions and cascade when the question is deleted.
- Choice position is unique per question. A partial unique index where `is_correct = true` allows at most one correct choice per question.
- `player_answers` reference a game, player, question, and choice. `(player_id, question_id)` is unique; deleting a selected choice is restricted while an answer refers to it.
- The original `questions.choices` JSONB and `correct_answer_index` columns remain alongside normalized choices for compatibility with the earlier Question Bank representation.
- `leaderboard` and `game_settings` are legacy schema tables. Current ranking is calculated from game players; current routes do not write those legacy tables.

The migration also permits nullable `host_id` and `question_set_id` on legacy sessions. New sessions created by gameplay set both values. Database constraints do not encode every service rule: for example, legal state transitions and answer timing are enforced in the service layer.

## 4. Security

- Registration validates school ID format/length, name length, email format, and password length/content. The service always assigns the `PLAYER` role.
- Passwords are hashed with bcryptjs. Login performs a dummy bcrypt comparison for an unknown school ID and returns the same `INVALID_CREDENTIALS` response for unknown IDs and wrong passwords.
- Login issues an HS256 JWT. On each authenticated request, middleware verifies the token and reads the account and current role from the database, so changed roles and deleted users take effect immediately.
- `requireUser` enforces sign-in and optional role gates. User administration requires `ADMIN`; session creation and control require `HOST`. Question-set routes require authentication, while their services enforce ownership; no HOST-only gate is applied to question-set authoring.
- The Library Game Hub uses a separate `X-Hub-Key`, compared with a timing-safe equality check. A JWT does not replace the Hub key.
- Validation errors use `{ error: { code, message } }`; unexpected server failures return a generic message while the error is logged server-side. Password hashes are excluded from normal user queries and API projections.
- Helmet is enabled with cross-origin resource policy `cross-origin`. CORS grants browser access only to exact origins in `CORS_ORIGINS`; requests without `Origin` are allowed. CORS is not authentication. Express trusts the first proxy for hosted deployments.
- Cover uploads are held in memory, limited to one 1 MiB PNG/JPEG file, checked against image structure/signatures, and saved under a generated UUID filename. Client filenames are not used as storage paths.
- In production, `DATABASE_URL` must be a PostgreSQL URL with a DNS hostname and `DB_SSL=true`. The configuration parses its connection fields rather than passing the raw URL to node-postgres, then supplies `ssl: { rejectUnauthorized: true }`. Node TLS verifies the certificate chain and, for the DNS host, the certificate hostname. Insecure or conflicting SSL query parameters are rejected; `sslmode=require` and `sslmode=verify-full` are accepted but do not replace the explicit TLS options. Production does not fall back to plaintext or unverified TLS. Non-production URL/local-field behavior is unchanged, and test mode ignores `DATABASE_URL`.
- Environment secrets belong in local `.env` or a private deployment secret manager. `.env` is not part of this specification or the repository deliverables.

## 5. Quality

The full Jest rerun on 2026-12-18 passed 18/18 suites and 176/176 tests against the isolated `tower_conquest_week17_test` database, comprising 7 Supertest/API suites and 11 unit suites. Three earlier runs exposed a test setup ordering issue in the allowed-origin CORS check; the test setup was corrected and the final full run passed. A separate 2026-12-17 coverage-enabled run records 91.60% statements, 79.37% branches, 94.41% functions, and 94.42% lines. Newman 4.4.1 passed 67 requests and 68 assertions; interactive Swagger checks and six local curl-style security checks also passed. Coursework report and logs are maintained separately from this deployment branch. Manual Postman UI cases/screenshots and hosted Render smoke testing remain pending.

The project-session output dated 2026-12-16 records a Week 14 integration run with 59 passing tests across 13 suites and 87.40% line coverage (83.28% statements, 68.38% branches, 83.59% functions). This is the pre-Week-15 baseline. The output is not saved as a repository artifact, so these historical numbers cannot be independently rechecked from this checkout.

The project-session output dated 2026-12-16 records `npm run test:safe -- --runInBand` passing 37 tests across 9 suites, including the Week 15 documentation API tests. Those tests check the Swagger UI and raw OpenAPI route, YAML parsing, operation count, summary/response presence, component references, security schemes, and correspondence to implemented routes. The safe Jest configuration omits the default global setup, which invokes the database wipe script. The test output is not saved as a repository artifact. The `scripts/ci-check.js` check was not run; it is protected and must not be modified.

The Week 13 Postman collection is `postman/Tower-Conquest-Week13.postman_collection.json`; it includes the question-set, cover-upload, gameplay, and results flows. Its Hub key variable must be supplied locally and is not stored in the collection.

## 6. Deployment

The Render Blueprint is `render.yaml`. It declares the `tower-conquest-api` web service and `tower-conquest-db` PostgreSQL database. The service sets `DB_SSL=true`, uses the platform `PORT`, and starts with `npm run start:render`. Production `DATABASE_URL` is marked `sync: false` and must be set privately in the Render Dashboard to the database's external URL; the Blueprint does not supply the internal connection string. Retain the complete DNS hostname for hostname verification. Render's external endpoint may require enabling external access and allowlisting the service's outbound IP ranges. The runtime uses Node's trusted CA store and no custom CA. `JWT_SECRET` is generated by the Blueprint; the Hub key, CORS origins, database URL, and initial administrator values are configured privately. The start script applies migrations, invokes `scripts/create-admin.js`, and starts the server; it does not seed demo accounts. Deployment has not been tested.

The prior project-session report records a local production rehearsal on a separate local rehearsal database, with migrations applied, health returning HTTP 200 and the database up, and admin login returning HTTP 200. No durable execution log is present in this checkout, so that report cannot be independently verified here. This is not a Render deployment. Render deployment, a live API URL, external Swagger verification, and release publication remain unverified until the new Blueprint is deployed and smoke-tested.

## 7. Design decisions and reasons

The repository records implementation choices but not a decision log. The alternatives below are comparisons with plausible options, not claims about undocumented development discussions.

1. **Separate routes, controllers, services, and repositories.** The source uses these distinct layers so HTTP formatting, game rules, and SQL access have separate responsibilities. A single route module could be shorter, but would mix authorization and persistence logic and make service rules harder to unit test.
2. **Add normalized choices while retaining legacy JSON choice fields.** The gameplay migration explicitly keeps `questions.choices` and `correct_answer_index` while adding `question_choices`. A JSON-only design would avoid extra tables, but normalized rows support relational choice IDs, uniqueness, and answer foreign keys. The cost is duplicated choice representation during compatibility.
3. **Keep scoring and timing on the server.** The answer API accepts only `question_id` and `choice_id`; the server measures elapsed time and calculates points. Client-provided score/time would reduce server work but could be forged. The accepted cost is recording and processing each answer on the server.
4. **Backstop duplicate gameplay actions with database uniqueness.** The schema uniquely constrains player/session seats and player/question answers in addition to service checks. Service-only checks would be simpler, but concurrent requests could race. The database indexes make those rules durable; conflicting concurrent requests must be handled as conflicts.
5. **Read the account role from the database for each authenticated request.** The middleware does not trust the token's role as the final authorization source. A purely stateless role claim would avoid a lookup but would leave stale privileges active until token expiry. The cost is one account lookup per authenticated request.
6. **Use a separate Hub key for results.** `GET /results` is protected independently from user JWT routes so the Library Game Hub can consume the integration without an end-user account. Reusing user JWTs would unify credentials but couple Hub access to account lifecycle.
7. **Store covers under generated names after validating image bytes.** UUID paths and content checks reduce filename/path and disguised-file risks. Directly trusting uploaded filenames or MIME type would be simpler but unsafe. Memory buffering keeps writes controlled, at the cost of a strict 1 MiB limit.
