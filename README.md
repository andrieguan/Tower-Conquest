# Bibliopolis Tower Conquest API

Backend API for **Bibliopolis Tower Conquest**, a tactical multiplayer quiz game for the SorSU Bulan Campus library.

**Course:** CS 313 – Software Engineering 1

**Academic Year:** 2026–2027

**Developer:** Guan Andrie G. (`andrieguan`)

**Program/Section:** BSCS 3-2

**Group:** Team 10

This is my own backend build of my group's game concept. Every commit in this repository was made by me using Git on my own computer or in my own Codespace.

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

The project currently has five main database tables:

| Table | Purpose |
|---|---|
| `users` | Stores user accounts and authentication information |
| `game_sessions` | Stores game session information and status |
| `players` | Stores player participation, nickname, score, and completion status |
| `leaderboard` | Stores leaderboard records |
| `game_settings` | Stores game configuration settings |

The password migration adds a `password_hash` column to the existing `users` table.

## Results and Player Ranking

The results API returns games whose status is `CLOSED`.

Players marked as completed receive a rank based on their scores. Players with equal scores share the same rank, and the next rank is skipped. Players who are not marked as completed receive a `null` rank.

The API uses the stored `completed` Boolean field. The gameplay code that changes this field is not included in the current results implementation.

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
| `npm run check` | Runs the project checks |
| `npm run dev` | Starts the development server |
| `npm start` | Starts the API server |

**Warning:** `npm run db:reset` deletes all tables and data in the configured database's `public` schema before rebuilding it. Use it only with a database intended for development or testing. Production use is blocked by the reset script.

## Automated Testing

Run the test suite:

```bash
npm test
```

Run the project checks:

```bash
npm run check
```

The automated tests cover authentication, user administration, API behavior, and results ranking.

## Demo Accounts

The local/test seeders provide these demo accounts:

| School ID | Password | Seeded Role |
|---|---|---|
| `SCH001` | `DemoPlayer123` | PLAYER |
| `SCH002` | `DemoHost123` | HOST |
| `SCH003` | `DemoPlayer123` | PLAYER |

These credentials are for local testing only. Do not use them in production.

## Project Notes

This repository contains the backend implementation for the Bibliopolis Tower Conquest project. Features and documentation for later development milestones may be added as the project progresses.