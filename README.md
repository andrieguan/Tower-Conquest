# Bibliopolis Tower Conquest API

Backend API for **Bibliopolis Tower Conquest**, a tournament game for the SorSU Bulan Campus library.
CS 313 Software Engineering 1, A.Y. 2026-2027.

- Developer: [Guan Andrie] (andrieguan), BSCS [3-2]
- Group and game concept: [Team 10 Bibliopolis Tower Conquest]

This is my own build of my group's game concept. Every commit in this repository was made by me, with Git, on my own computer or in my own Codespace.

## Tech stack

| Layer | Tool |
|---|---|
| Runtime | Node.js 22 LTS or newer |
| Web framework | Express 5 |
| Database | PostgreSQL 16 or newer |
| ORM and migrations | Sequelize 6 with sequelize-cli |

## Setup

```
git clone https://github.com/andrieguan/Tower-Conquest.git
cd Tower-Conquest
npm install
```

Copy `.env.example` to `.env`, then put your own PostgreSQL password in `DB_PASSWORD`.

```
npm run db:create     (first time only)
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

## Environment variables

| Key | Example | Purpose |
|---|---|---|
| NODE_ENV | development | Which config block to use |
| PORT | 3001 | Port the API listens on (the library assigns the final port at deployment) |
| DB_HOST | 127.0.0.1 | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | your_game_slug | Database name: your game slug, with underscores |
| DB_USER | postgres | Database user |
| DB_PASSWORD | (your own) | Database password. Never commit this. |
| HUB_API_KEY | dev-hub-key | Key the Library Game Hub sends to read results. The library gives the real one at deployment. |

## Endpoints (Hub Contract v1.2)

Base URL: `http://localhost:3001/api/v1`
| Method | Path | Who may call it | Purpose |
|---|---|---|---|
| GET | /health | Public | Check API and database status |
| GET | /game-info | Public | Get game information |
| GET | /results | Library Game Hub (requires `X-Hub-Key`) | Get finished game results |
| GET | /game-settings | HOST | List game settings |
| GET | /game-settings/:id | HOST | Get one game setting |
| POST | /game-settings | HOST | Create a game setting |
| PATCH | /game-settings/:id | HOST | Update a game setting |
| DELETE | /game-settings/:id | HOST | Delete a game setting |
| POST | /sessions | HOST | Create a game session |
| GET | /sessions/:code | Authenticated user | Get a game session |
| PATCH | /sessions/:code | HOST | Update a game session |
| POST | /sessions/:code/players | Authenticated user | Join a game session |

## What "completed" means in my game

[A player is considered to have completed the game when they successfully reach the final tower and finish all levels. Players who do not finish all levels are not considered to have completed the game."]

## Tables

- `users` – Stores user account information.
- `game_sessions` – Stores game session information.
- `leaderboard` – Stores player scores and rankings.
- `game_settings` – Stores the game's configuration settings.
- `players` – Stores players who participate in game sessions.

## Database scripts

| Command | What it does |
|---|---|
| npm run db:migrate | Runs migrations that have not run yet |
| npm run db:migrate:status | Lists every migration as up or down |
| npm run db:seed | Loads the seed data |
| npm run db:check | Counts the rows in every table |
| npm run db:reset | Empties the database, rebuilds every table and reloads the seed data |
| npm run check | Runs the same automatic check that GitHub runs after every push |
