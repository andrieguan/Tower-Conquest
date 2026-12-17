# Changelog

All notable changes for Bibliopolis Tower-Conquest are recorded here. Version entries describe local implementation state and do not imply publication or deployment.

## [1.0.0] - Pending release

### Added

- Account registration and login, role-based user administration, and Library Game Hub results integration.
- Public Question Bank listing, owner-scoped question-set management, ordered question and choice CRUD, and validated cover image uploads.
- Host-created game sessions, player joining, timed question progression, server-side answer scoring, duplicate-answer protection, leaderboard ranking, and closed-game results.
- OpenAPI 3 specification and local Swagger UI at `/api/v1/docs/`.
- Technical specification, migration-derived data dictionary, generated API reference, user guide, SE2 handoff, and six system diagrams.

### Security

- bcrypt password hashing, JWT authentication with current role lookup, role and ownership checks, and a separate Hub API key.
- Helmet headers, allow-list CORS, input validation, safe error responses, and constrained PNG/JPEG cover uploads.
- Render startup configuration applies migrations and creates the initial admin without seeding demo accounts.

### Testing and quality

- The Week 17 integration run records 18/18 Jest suites and 176/176 tests passing against the isolated `tower_conquest_week17_test` database. A separate coverage run records 91.60% statements, 79.37% branches, 94.41% functions, and 94.42% lines. The coursework evidence files are maintained separately from this deployment branch.
- The full Week 17 suite contains 7 Supertest/API suites and 11 unit suites. Manual Postman execution, Runner/Newman evidence, live Swagger/security checks, GitHub Actions run evidence, and Render smoke testing remain pending.
- The project-session output dated 2026-12-16 records the Week 14 baseline as 59 passing tests across 13 suites and 87.40% line coverage; no run log or coverage artifact is checked in.
- The project-session output dated 2026-12-16 records the database-safe Jest run passing 37 tests across 9 suites, including documentation API tests; no run log is checked in.
- Added a Postman collection for the Week 13 Question Bank and gameplay API flows.

### Deployment preparation

- Added/verified a Render Blueprint, production database URL and SSL configuration, environment-based first-admin setup, and health-check path.
- A prior project-session report records a local production rehearsal against a separate local database; no durable run log is checked in. No cloud deployment, live URL, Git tag, or published release is claimed.

## Release preparation status

`package.json` currently reports version `1.0.0`. This entry is prepared locally and remains pending review, deployment approval, and later publication approval. No Git tag or GitHub release has been created.
