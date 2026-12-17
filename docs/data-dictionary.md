# Data Dictionary

> Generated from the ordered Sequelize migrations by `npm run docs:dictionary`. Human-written table and column descriptions are stored in `docs/data-dictionary-descriptions.json`; update that source before regenerating.

**Tables documented:** 9

This generator records migration declarations in memory. It does not connect to or change a database.

## `users`

Registered player, host, and administrator accounts.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `user_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for the account. |
| `username` | VARCHAR(255) | No | — | unique | Unique login-facing username; registration currently sets this to the school ID. |
| `school_id` | VARCHAR(255) | Yes | — | — | School identifier used for login; nullable for legacy records. |
| `full_name` | VARCHAR(255) | Yes | — | — | Name displayed to other users and used as the default player nickname. |
| `email` | VARCHAR(255) | Yes | — | — | Account email address; optional in the database schema. |
| `role` | VARCHAR(255) | Yes | — | — | Authorization role: PLAYER, HOST, or ADMIN; nullable for legacy records. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the account row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the account row was last updated. |
| `password_hash` | VARCHAR(60) | Yes | — | — | bcrypt password hash; excluded from normal model queries and API responses. |

### Indexes and table constraints

- PRIMARY KEY (user_id)
- UNIQUE (username)

## `game_sessions`

Game instances, their state, host, selected question set, and current timed question.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `game_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for a game session. |
| `session_code` | VARCHAR(6) | No | — | unique | Unique six-digit code players use to join the session. |
| `game_name` | VARCHAR(255) | No | — | — | Display name supplied by the host when creating the session. |
| `status` | VARCHAR(255) | No | `waiting` | — | Session state; legacy database default is lowercase waiting, while gameplay creates WAITING, RUNNING, and CLOSED states. |
| `started_at` | TIMESTAMP WITH TIME ZONE | Yes | — | — | Time the host started the game; null before it starts. |
| `ended_at` | TIMESTAMP WITH TIME ZONE | Yes | — | — | Time the host closed the game; null until closure. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the session row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the session row was last updated. |
| `host_id` | INTEGER | Yes | — | FK → users.user_id; CASCADE update / RESTRICT delete | User who owns and controls the session; references users.user_id. |
| `question_set_id` | INTEGER | Yes | — | FK → question_sets.question_set_id; CASCADE update / RESTRICT delete | Question set used by this session; references question_sets.question_set_id. |
| `current_position` | INTEGER | No | `0` | — | One-based position of the current question; zero while waiting. |
| `question_started_at` | TIMESTAMP WITH TIME ZONE | Yes | — | — | Server timestamp used to measure answer time for the current question. |

### Indexes and table constraints

- PRIMARY KEY (game_id)
- UNIQUE (session_code)
- FOREIGN KEY (host_id) REFERENCES users.user_id ON UPDATE CASCADE ON DELETE RESTRICT
- FOREIGN KEY (question_set_id) REFERENCES question_sets.question_set_id ON UPDATE CASCADE ON DELETE RESTRICT

## `leaderboard`

Legacy standalone leaderboard table retained in the schema; current game rankings are calculated from players and answers.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `leaderboard_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for a legacy leaderboard row. |
| `player_name` | VARCHAR(255) | No | — | — | Player name stored by the legacy leaderboard design. |
| `score` | INTEGER | No | `0` | — | Stored score; defaults to zero. |
| `level_reached` | INTEGER | No | `1` | — | Legacy level value; defaults to one. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the leaderboard row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the leaderboard row was last updated. |

### Indexes and table constraints

- PRIMARY KEY (leaderboard_id)

## `game_settings`

Legacy global sound settings retained from the initial project schema.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `setting_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for the settings row. |
| `music_volume` | INTEGER | Yes (implicit) | `80` | — | Music volume value; defaults to 80. |
| `sfx_volume` | INTEGER | Yes (implicit) | `100` | — | Sound-effects volume value; defaults to 100. |
| `is_muted` | BOOLEAN | Yes (implicit) | `false` | — | Whether sound is muted; defaults to false. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the settings row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the settings row was last updated. |

### Indexes and table constraints

- PRIMARY KEY (setting_id)

## `players`

A user's seat, nickname, score, and completion state within a game.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `player_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for a player seat. |
| `game_id` | INTEGER | No | — | FK → game_sessions.game_id; CASCADE update / CASCADE delete | Session containing this seat; references game_sessions.game_id and cascades on session deletion. |
| `user_id` | INTEGER | No | — | FK → users.user_id; CASCADE update / CASCADE delete | Account occupying this seat; references users.user_id and cascades on account deletion. |
| `nickname` | VARCHAR(255) | No | — | — | Name shown on the game leaderboard. |
| `score` | INTEGER | No | `0` | — | Server-maintained accumulated points; defaults to zero. |
| `completed` | BOOLEAN | No | `false` | — | Whether the player answered every question in the session; defaults to false. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the player joined the session. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the seat or score was last updated. |

### Indexes and table constraints

- PRIMARY KEY (player_id)
- FOREIGN KEY (game_id) REFERENCES game_sessions.game_id ON UPDATE CASCADE ON DELETE CASCADE
- FOREIGN KEY (user_id) REFERENCES users.user_id ON UPDATE CASCADE ON DELETE CASCADE
- UNIQUE players_game_user_unique (game_id, user_id)

## `questions`

Question Bank entries and owned question-set questions; legacy JSON choices remain for compatibility.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `question_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for a question. |
| `question_text` | TEXT | No | — | — | Prompt shown to a player. |
| `choices` | JSONB | No | — | — | Legacy JSONB array of choice strings, retained alongside normalized question_choices rows. |
| `correct_answer_index` | INTEGER | No | — | — | Zero-based correct choice index in the legacy JSON choices array. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the question row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the question row was last updated. |
| `question_set_id` | INTEGER | Yes | — | FK → question_sets.question_set_id; CASCADE update / CASCADE delete | Owning set for managed questions; nullable for legacy preload questions; references question_sets.question_set_id. |
| `position` | INTEGER | Yes | — | — | One-based order within a question set; nullable for legacy preload questions. |

### Indexes and table constraints

- PRIMARY KEY (question_id)
- FOREIGN KEY (question_set_id) REFERENCES question_sets.question_set_id ON UPDATE CASCADE ON DELETE CASCADE
- UNIQUE INDEX questions_set_position_unique (question_set_id, position) WHERE question_set_id IS NOT NULL

## `question_sets`

Question collections owned by users and used to configure game sessions.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `question_set_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for a question set. |
| `owner_id` | INTEGER | No | — | FK → users.user_id; CASCADE update / RESTRICT delete | User who owns the set; references users.user_id and restricts owner deletion. |
| `title` | VARCHAR(160) | No | — | — | Required question-set title, limited to 160 characters by the schema. |
| `description` | TEXT | Yes | — | — | Optional descriptive text for the set. |
| `cover_image_path` | VARCHAR(255) | Yes | — | — | Optional relative public path for the validated PNG or JPEG cover. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the set was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the set was last updated. |

### Indexes and table constraints

- PRIMARY KEY (question_set_id)
- FOREIGN KEY (owner_id) REFERENCES users.user_id ON UPDATE CASCADE ON DELETE RESTRICT

## `question_choices`

Normalized ordered answer choices for managed questions, including the server-only correct flag.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `choice_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for a choice. |
| `question_id` | INTEGER | No | — | FK → questions.question_id; CASCADE update / CASCADE delete | Question that owns this choice; references questions.question_id and cascades on question deletion. |
| `choice_text` | TEXT | No | — | — | Text presented for this answer option. |
| `position` | INTEGER | No | — | — | One-based choice order within the question. |
| `is_correct` | BOOLEAN | No | `false` | — | Server-side correctness flag; a partial unique index permits at most one true row per question. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the choice row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the choice row was last updated. |

### Indexes and table constraints

- PRIMARY KEY (choice_id)
- FOREIGN KEY (question_id) REFERENCES questions.question_id ON UPDATE CASCADE ON DELETE CASCADE
- UNIQUE INDEX question_choices_position_unique (question_id, position)
- UNIQUE INDEX question_choices_question_choice_unique (question_id, choice_id)
- INDEX question_choices_question_id_idx (question_id)
- UNIQUE INDEX question_choices_one_correct_unique (question_id) WHERE is_correct = true

## `player_answers`

One recorded response per player and question, with server-measured elapsed time and awarded points.

| Column | Type | Nullable | Default | Key and constraints | Description |
|---|---|---:|---|---|---|
| `answer_id` | INTEGER | No | — | PK, auto-increment | Surrogate primary key for an answer record. |
| `game_id` | INTEGER | No | — | FK → game_sessions.game_id; CASCADE update / CASCADE delete | Game where the answer was submitted; references game_sessions.game_id and cascades on deletion. |
| `player_id` | INTEGER | No | — | FK → players.player_id; CASCADE update / CASCADE delete | Player seat submitting the answer; references players.player_id and cascades on deletion. |
| `question_id` | INTEGER | No | — | FK → questions.question_id; CASCADE update / CASCADE delete | Question answered; references questions.question_id and cascades on deletion. |
| `choice_id` | INTEGER | No | — | FK → question_choices.choice_id; CASCADE update / RESTRICT delete | Selected choice; references question_choices.choice_id and restricts choice deletion. |
| `elapsed_ms` | INTEGER | No | — | — | Elapsed milliseconds measured by the server from question_started_at. |
| `is_correct` | BOOLEAN | No | — | — | Whether the selected choice matched the server-side correct choice. |
| `points_awarded` | INTEGER | No | `0` | — | Server-calculated points for the answer; defaults to zero. |
| `answered_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Server timestamp when the answer was accepted. |
| `created_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the answer row was created. |
| `updated_at` | TIMESTAMP WITH TIME ZONE | No | `CURRENT_TIMESTAMP` | — | Timestamp when the answer row was last updated. |

### Indexes and table constraints

- PRIMARY KEY (answer_id)
- FOREIGN KEY (game_id) REFERENCES game_sessions.game_id ON UPDATE CASCADE ON DELETE CASCADE
- FOREIGN KEY (player_id) REFERENCES players.player_id ON UPDATE CASCADE ON DELETE CASCADE
- FOREIGN KEY (question_id) REFERENCES questions.question_id ON UPDATE CASCADE ON DELETE CASCADE
- FOREIGN KEY (choice_id) REFERENCES question_choices.choice_id ON UPDATE CASCADE ON DELETE RESTRICT
- UNIQUE INDEX player_answers_one_per_question_unique (player_id, question_id)
- INDEX player_answers_game_id_idx (game_id)
