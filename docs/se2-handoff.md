# SE2 Frontend Handoff

## Project overview

Tower-Conquest is a backend API for the Bibliopolis library quiz game. The repository includes player/host/admin authentication and role checks, question-set authoring, game sessions, timed answering and scoring, leaderboard output, and a Library Game Hub results endpoint. It does not contain a frontend; the flows below are integration targets for a future client.

## API base and documentation

- Local API base: `http://localhost:3001/api/v1`
- Interactive docs: `http://localhost:3001/api/v1/docs/`
- Raw OpenAPI: `http://localhost:3001/api/v1/docs/openapi.yaml`
- Live API URL: **Pending deployment.** Do not hard-code a production address until a deployment is approved and verified.

## Authentication and roles

1. Register a player with `POST /auth/register`, or use an administrator-provisioned host/admin account.
2. Log in with `POST /auth/login`. Store the returned `token` securely in the client session and send `Authorization: Bearer <token>` on protected requests. Current default token lifetime is one hour (`JWT_EXPIRES_IN` can configure it); there is no refresh-token endpoint.
3. The backend verifies the token and reloads the account's current role for each authenticated request. A role change therefore takes effect without waiting for an old role claim to expire.
4. Any authenticated account (`PLAYER`, `HOST`, or `ADMIN`) can author and manage its own question sets; ownership is checked, but these routes do not require the `HOST` role. `HOST` is required to create and control sessions. `ADMIN` is required to list users and change roles. Registration always assigns `PLAYER`.
5. The Library Game Hub uses a separate `X-Hub-Key` for `/results`; do not send that key from a public frontend.

## CORS

Configure `CORS_ORIGINS` on the API as a comma-separated list of exact frontend origins, such as a local development origin and the eventual deployed frontend origin. Requests without an `Origin` header are allowed. A disallowed browser origin receives no `Access-Control-Allow-Origin` grant. CORS does not authenticate a request; JWT and Hub-key checks remain required.

## Frontend flow to endpoint mapping

| Role / screen or flow | Backend endpoints | Auth and notes |
|---|---|---|
| Player registration | `POST /auth/register` | Public; creates a PLAYER only. |
| Sign in and account profile | `POST /auth/login`, `GET /auth/me` | Login public; profile requires JWT. |
| Game code entry / lobby | `POST /sessions/{code}/players`, `GET /sessions/{code}` | JWT; maximum 30 seated players, host excluded; a 31st new player receives `SESSION_FULL`; rejoin returns the existing seat. Session details are host/seated-player only. |
| Live question | `GET /sessions/{code}/question` | JWT; player must be seated or be the host. Correctness is omitted. Host must advance the session. |
| Submit choice / score feedback | `POST /sessions/{code}/answers` | JWT; send only `question_id` and `choice_id`; response includes server timing and points. One answer per question. |
| In-game scoreboard | `GET /sessions/{code}/leaderboard?limit=10` | JWT; limit 1–50; only the host or a seated player can read it. |
| Authenticated user's question-set library | `GET /question-sets`, `POST /question-sets`, `GET /question-sets/{id}` | JWT; any role may author; each set is scoped to its owner. `include=questions` returns nested content. |
| Authenticated user's question authoring | `GET/POST /question-sets/{id}/questions`, `GET/PATCH/DELETE /questions/{id}` | JWT and ownership; at least two non-empty choices and one zero-based correct index. |
| Authenticated user's cover selection | `PUT /question-sets/{id}/cover` | JWT and ownership; multipart field `cover`, PNG/JPEG up to 1 MiB. |
| Host session setup | `POST /sessions` | HOST JWT; provide game name and owned set ID; set must have at least one question. |
| Host game controls | `PATCH /sessions/{code}` | HOST JWT; `{status: RUNNING}`, `{current_position: next}`, or `{status: CLOSED}`. |
| Admin user management | `GET /users`, `PATCH /users/{id}/role` | ADMIN JWT; supported roles PLAYER, HOST, ADMIN. The last admin and self-demotion are protected. |
| Library Game Hub results | `GET /results?since=...` | Private `X-Hub-Key`, not a player token. Returns closed-game results and podium. |
| Service status | `GET /health`, `GET /game-info` | Public; health includes database state. |

## Request and response conventions

JSON bodies use `application/json`; cover upload uses `multipart/form-data`. List responses provide `data` and `meta` pagination fields. Most managed resource responses use a `data` envelope; auth endpoints use `user` or a token response, while the Hub response has `game`, `developer`, `generated_at`, and `results`.

Errors use `{ "error": { "code": "...", "message": "..." } }`; validation failures can include `details`. Common codes include `VALIDATION_ERROR`, `AUTH_REQUIRED`, `INVALID_TOKEN`, `FORBIDDEN`, `NOT_QUESTION_SET_OWNER`, `QUESTION_SET_IN_USE`, `SESSION_NOT_FOUND`, `NOT_NEXT_QUESTION`, `ALREADY_ANSWERED`, and `INTERNAL_ERROR`. Refer to OpenAPI for exact request schemas, response bodies, and status codes.

## Known limitations

- There is no frontend, WebSocket/push transport, password-reset flow, or JWT refresh endpoint in this repository.
- Hosts manually advance questions; clients will need to poll session/question/leaderboard state or add a future real-time channel.
- Session detail and leaderboard reads require the user to be the host or a seated player. Admin role alone does not grant access.
- The service enforces a maximum of 30 seated players, excluding the host. A new player receives `SESSION_FULL` when full; an existing player can rejoin without taking another seat.
- A question set becomes immutable once any session references it.
- The live API URL, deployed Swagger UI, and cross-origin behavior on a hosted frontend are pending deployment.

## Prioritized frontend and integration backlog

1. **P1 — Deliver player and host client flows.** Registration, lobby, question display, answer submission, authenticated question-set management, and host progression are the core game experience; no frontend is included yet.
2. **P1 — Complete approved deployment and integration verification.** The client needs a stable HTTPS base URL, configured CORS origin, private secrets, and a live health/docs check before release.
3. **P2 — Add polling/backoff or a real-time update channel.** The current REST API has no push events; a client needs a reliable way to notice host progression and score changes.
4. **P3 — Add password recovery and token renewal if required by the final client.** Neither flow exists in the current API.

These are future client/integration tasks, not completed features.
