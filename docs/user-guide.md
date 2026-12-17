# User Guide

Tower-Conquest currently provides a backend API. A browser or mobile client must call these endpoints; this repository does not include completed player, host, or admin screens.

**API base:** `http://localhost:3001/api/v1` locally. See the [OpenAPI specification](../src/docs/openapi.yaml) or open Swagger UI at `http://localhost:3001/api/v1/docs/`. A live URL is pending deployment.

For protected requests, send `Authorization: Bearer <token>` using the JWT from login. Never place a real token or Hub key in source control.

## Players

### Register

Call `POST /auth/register` without authentication:

```json
{
  "school_id": "STUDENT-100",
  "full_name": "Sample Player",
  "email": "player@example.test",
  "password": "SamplePass123"
}
```

School ID must be 3–20 letters, digits, or hyphens. Name is required and at most 100 characters. Password must be 8–72 characters with at least one letter and one digit. Registration always creates a `PLAYER` account. A successful response is HTTP 201 with `{ "user": { ... } }`. Common errors: HTTP 400 `VALIDATION_ERROR`; HTTP 409 `SCHOOL_ID_EXISTS`, `EMAIL_EXISTS`, or `USERNAME_EXISTS`.

### Log in and view your profile

Call `POST /auth/login` with `{ "school_id": "STUDENT-100", "password": "SamplePass123" }`. HTTP 200 returns `token`, `token_type`, `expires_in`, and a public `user` object. Invalid credentials receive HTTP 401 `INVALID_CREDENTIALS` with the same safe message whether the school ID is unknown or the password is wrong. Use the returned token for `GET /auth/me`; without a token it returns HTTP 401 `AUTH_REQUIRED`.

### Join and play a game

Enter a host's six-digit code and call `POST /sessions/{code}/players` with the JWT. A session seats at most 30 players; the host is not counted. HTTP 201 means a new seat was created; HTTP 200 means the existing seat was returned on rejoin, even when the session is full. A 31st new player receives HTTP 409 `SESSION_FULL`. An invalid code returns HTTP 400 `INVALID_SESSION_CODE`; an unknown session returns HTTP 404 `SESSION_NOT_FOUND`; a started or closed session returns HTTP 409 `SESSION_NOT_JOINABLE`.

After the host starts the game, call `GET /sessions/{code}/question`. A seated player receives the current position, question text, and choices without correctness flags. Non-members receive HTTP 403 `NOT_SESSION_MEMBER`; a session that is not running returns HTTP 409 `GAME_NOT_RUNNING`.

Submit one answer using `POST /sessions/{code}/answers`:

```json
{ "question_id": 34, "choice_id": 91 }
```

The endpoint returns HTTP 201 with `elapsed_ms`, `points_awarded`, and the updated score. The server rejects extra client-supplied timing or score fields. Wrong or later-than-20-second answers receive zero points. Correct answers use the server's 1,000 point timing formula. Common errors include HTTP 400 `INVALID_ANSWER` or `CHOICE_NOT_IN_QUESTION`, HTTP 403 `PLAYER_NOT_SEATED`, and HTTP 409 `QUESTION_NOT_CURRENT`, `ALREADY_ANSWERED`, or `GAME_NOT_RUNNING`.

### View the leaderboard and results

Call `GET /sessions/{code}/leaderboard?limit=10` with a JWT. Only the session host or a seated player may read it; an authenticated outsider, including an Admin who is not the host or seated, receives HTTP 403 `NOT_SESSION_MEMBER`. `limit` may be 1–50. The response includes score, completion, and rank; incomplete players have a null rank. Invalid limits return HTTP 400 `INVALID_LIMIT`; missing sessions return HTTP 404.

Closed-game results for the Library Game Hub are described in the Hub section below. There is no separate public player results endpoint.

## Question Bank authors (any authenticated role)

### Create and manage question sets

Sign in with any account role (`PLAYER`, `HOST`, or `ADMIN`). The question-set routes require authentication and scope management to the signed-in account; they do not require the `HOST` role. `GET /question-sets` lists only sets owned by the signed-in user. Create a set with `POST /question-sets`:

```json
{ "title": "Network Basics", "description": "Introductory questions" }
```

Titles are required and limited to 160 characters. `GET /question-sets/{id}?include=questions` returns the set and its ordered questions. Use `PATCH /question-sets/{id}` to update its title or description, and `DELETE /question-sets/{id}` to remove it. Other users receive HTTP 403 `NOT_QUESTION_SET_OWNER`; an unknown set returns HTTP 404 `QUESTION_SET_NOT_FOUND`. Invalid paging, sorting, or content returns HTTP 400 with a specific error code such as `INVALID_PAGE`, `INVALID_SORT`, or `INVALID_QUESTION_SET`.

### Add and manage questions

Use `GET /question-sets/{id}/questions` to list questions, or `POST` to add one:

```json
{
  "question_text": "Which protocol resolves domain names?",
  "choices": ["DNS", "DHCP", "HTTP"],
  "correct_answer_index": 0
}
```

Provide at least two non-empty choice strings. The correct-answer index is zero-based and must point inside the choices array. The server assigns question and choice positions. The API does not return the correct-answer flag/index in read responses. Update or remove an owned question with `PATCH /questions/{id}` or `DELETE /questions/{id}`. A set becomes frozen as soon as a session is created from it; later edits or deletion return HTTP 409 `QUESTION_SET_IN_USE`.

### Upload a cover

Call `PUT /question-sets/{id}/cover` as multipart form data with the file field named `cover`. One valid PNG or JPEG image up to 1 MiB is accepted. The response includes `cover_image_path`; that generated path is served under `/uploads/covers/`. Invalid or missing images return HTTP 400; oversized files return HTTP 413 `COVER_TOO_LARGE`. Ownership and in-use rules still apply.

## Hosts: game control

Create a session from an owned non-empty set with `POST /sessions`:

```json
{ "game_name": "Networking Round", "question_set_id": 12 }
```

The response contains a six-digit `session_code` and `WAITING` status. The owner must have the `HOST` role. Players join with the code. Start with `PATCH /sessions/{code}` and `{ "status": "RUNNING" }`. The first question timer starts on the server. Advance one at a time with `{ "current_position": 2 }`; skipped or repeated positions return HTTP 409 `NOT_NEXT_QUESTION`, and positions beyond the set return `NO_MORE_QUESTIONS`. Close with `{ "status": "CLOSED" }`. Only the host may start, advance, or close; other users receive HTTP 403 `NOT_SESSION_OWNER`.

`GET /sessions/{code}` returns session state and seated players only to the session host or a seated player. An authenticated outsider, including an Admin who is not the host or seated, receives HTTP 403 `NOT_SESSION_MEMBER` without session or player data. The host controls progression through `PATCH`; seated players poll the question and leaderboard routes.

## Admins

The first administrator is created by the local or production setup script using private `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` environment values. Public registration cannot select an administrator role.

`GET /users` lists public user fields and requires `ADMIN`. `PATCH /users/{id}/role` accepts `{ "role": "PLAYER" }`, `{ "role": "HOST" }`, or `{ "role": "ADMIN" }`. An administrator cannot demote their own account or demote the last administrator. Expect HTTP 401 `AUTH_REQUIRED` for no login, HTTP 403 for a non-admin or self-demotion, HTTP 400 `INVALID_USER_ID` or `VALIDATION_ERROR`, HTTP 404 `USER_NOT_FOUND`, and HTTP 409 `LAST_ADMIN_REQUIRED`.

## Library Game Hub

The Hub integration is `GET /results`, protected by the private `X-Hub-Key` header. It returns game metadata, generation time, and games whose status is `CLOSED`, with players and a podium. Add `?since=2026-12-01T00:00:00Z` to filter by end time. Missing or incorrect keys return HTTP 401 `HUB_KEY_REQUIRED`; malformed dates return HTTP 400 `INVALID_SINCE`. Do not use a player JWT in place of the Hub key.

`GET /health` is also available to the service operator and reports whether the database can be reached; it does not require a Hub key.

## When something goes wrong

- **`AUTH_REQUIRED` or `INVALID_TOKEN` (401):** log in again and send `Authorization: Bearer <token>`.
- **`FORBIDDEN` or `NOT_QUESTION_SET_OWNER` (403):** use the account with the required role or question-set ownership.
- **`NOT_FOUND` errors (404):** check the numeric ID or six-digit session code.
- **`QUESTION_SET_IN_USE` (409):** the set is frozen because a session already references it; create a new set for changed content.
- **`ALREADY_ANSWERED` (409):** answers are final and can be submitted once per player per question.
- **`GAME_NOT_RUNNING` (409):** ask the host to start the session before loading or answering the current question.
- **`INVALID_LIMIT`, `INVALID_SORT`, or related 400 errors:** use documented bounds and allowed sort names.
- **`HUB_KEY_REQUIRED` (401):** ask the operator to configure the private Hub key; do not place it in a client bundle.
- **Health reports `database: down` or HTTP 503:** the operator should check the private database connection configuration and availability.
