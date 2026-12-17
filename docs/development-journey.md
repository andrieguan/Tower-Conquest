# Development Journey

## Scope and evidence standard

This account separates recorded Git history, current checkout evidence, and reports from earlier project sessions. Git dates below are the commit dates recorded by Git; they do not establish when all work began or who physically performed it. The current feature work is uncommitted, so Git history cannot date or attribute those files. No pull-request, merge, or release history is asserted here.

## Verifiable Git milestones

| Recorded date | Commit | Milestone shown by the commit subject and contents |
|---|---|---|
| 2026-10-17 | `def36d0` | Initial project snapshot: Express app, health/game-info/results routes, database configuration, CI files, and project setup. |
| 2026-10-17 | `24ed0e3` | Updated package metadata, game information, and README project description. |
| 2026-10-17 | `f0160ed` | Added the initial users, game-sessions, leaderboard, and game-settings migrations. |
| 2026-10-17 | `aa0e360` | Added demo users and a finished-game seeder. |
| 2026-10-17 | `f212fc6` | Added the players migration and revised the results query. |
| 2026-10-17 | `08d113b` | Expanded demo seed data for users and a finished game. |
| 2026-11-30 | `c2592e3` | Corrected README project details. |
| 2026-12-02 | `b9fe962` | Added account registration/login, JWT authentication, role middleware and user administration, with associated tests and a password migration. |

These are the commit entries visible in the current local branch history. Commit subjects and file changes establish the recorded milestones; they do not establish unrecorded discussions, authorship beyond Git metadata, or the absence of work elsewhere. The local log contains no pull-request metadata; no external pull-request history was checked.

## Current checkout milestones without Git dates

The working tree contains uncommitted changes for the Question Bank and gameplay (question sets, questions/choices, cover uploads, sessions, timed answers, scoring, and leaderboard), as well as security/server preparation, OpenAPI/Swagger, generated references, portfolio documentation, and diagram sources. Relevant implementation evidence includes `src/routes/question-sets.routes.js`, `src/routes/sessions.routes.js`, `src/services/question-sets.service.js`, `src/services/gameplay.service.js`, `db/migrations/`, `src/docs/openapi.yaml`, and `docs/diagrams/generate-diagrams.ps1`.

These files establish what is present in this checkout, not when each change was made or whether it was deployed. Migration filename timestamps are schema identifiers and are not treated as independent proof of a work date.

## Problems addressed and design choices visible in the implementation

- **Legacy question representation and gameplay choices:** `questions.choices` and `correct_answer_index` remain for legacy questions while managed questions use normalized `question_choices` rows. The migration and models show both representations; normalized rows provide stable choice IDs and relational constraints without removing legacy fields.
- **Question-set ownership and in-use content:** question-set routes require authentication, services scope sets to their owners, and sets used by sessions are frozen. This keeps authoring owner-scoped while preserving the question content used by a game.
- **Trusted scoring and duplicate answers:** the gameplay service computes timing and points on the server, while the migration adds a unique player/question answer constraint. This avoids trusting client-supplied scores and provides a database backstop for concurrent duplicate submissions.
- **Current authorization roles:** `current-user` reloads the account for authenticated requests. The actual route middleware requires `HOST` for session creation/control and `ADMIN` for user administration. Question-set authoring requires authentication and ownership, but does not require the `HOST` role; see `src/routes/question-sets.routes.js` and `src/routes/sessions.routes.js`.
- **Database-safe checks:** the normal Jest setup invokes the database wipe script, so a separate safe configuration omits that setup. See `jest.week14.safe.config.cjs` and `tests/setup/global-setup.js`. The safe configuration covers unit tests and database-free middleware/docs API tests; it is not the database-backed integration suite.

These are code-grounded design observations, not claims that a particular person recorded these decisions at a particular time.

## Existing validation evidence

Earlier project-session outputs dated 2026-12-16 record:

- A focused documentation API run: 1 suite and 5 tests passed.
- The database-safe suite: 9 suites and 37 tests passed with `npm run test:safe -- --runInBand`.
- The Week 14 integration baseline: 13 suites and 59 tests passed, with 87.40% line coverage (83.28% statements, 68.38% branches, 83.59% functions).
- Local generation commands reported 29 API-reference operations and 9 dictionary tables.
- A separate local production rehearsal report recorded migration, health, and admin-login success against a local rehearsal database.

These results are recorded in the project conversation and summarized in `docs/technical-spec.md` and `CHANGELOG.md`; console logs, coverage output, and rehearsal logs were not found as durable repository artifacts. They are historical session evidence, not test results rerun while writing this document. Week 17 Jest integration, coverage, Newman, Swagger, and local security evidence is maintained separately for coursework; it is distinct from the historical Week 14 runs and does not establish completion of manual Postman or hosted Render testing.

## Missing or unverified history

- The repository does not contain a dated work journal or saved run logs for the historical test and rehearsal results above.
- No pull-request links or external merge records were available to verify from the checkout and evidence reviewed.
- Current uncommitted changes cannot be assigned commit dates from Git history.
- Git author fields are metadata and are not used here to claim who personally performed the work.
- No Render deployment, live API URL, Git tag, or published release is verified or claimed.
