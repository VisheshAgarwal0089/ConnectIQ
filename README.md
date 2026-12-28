# ConnectIQ

**Find the right person to learn from.** ConnectIQ is a PostgreSQL-led mentorship discovery demo. Its responsive dashboard reads profiles, skills, demand, match scores, and request activity from PostgreSQL through a small Node.js API.

## Test the dashboard

From PowerShell in the project folder, run:

```powershell
.\scripts\start-demo.ps1
```

The script starts Docker Compose, applies the repeatable sample admin data, checks the API and database, then opens [the local dashboard](http://localhost:3000). To start it without opening a browser, use `-NoBrowser`. There is no login step: the dashboard opens as the seeded **Alex Morgan · ConnectIQ Demo Administrator** profile (user ID 1). This is a sample persona for testing the UI, not an authenticated account or a security admin.

The portfolio focus is the relational model and matching SQL. The API is a thin adapter, and the frontend is a presentation layer; the scoring and reporting logic live in the database.

## Run the full app

Requirements: Docker Desktop with the Linux engine running, plus Docker Compose. From a terminal in the repository folder:

```powershell
.\scripts\start-demo.ps1
```

Open [http://localhost:3000](http://localhost:3000) after the script reports that the API and database are healthy. The first startup creates a PostgreSQL database, loads the schema and deterministic seed data, installs the locked Node dependencies in the app container, and starts the UI/API. Startup needs an internet connection the first time to download the Docker images and npm package. The script runs the containers in the background; stop them with `docker compose down`.

Data persists in a Docker volume. To remove that volume and recreate the sample database from scratch, run `docker compose down -v` before starting it again.

### Run against a local PostgreSQL database

Create an empty PostgreSQL 14+ database, then run `schema/01_schema.sql`, `data/02_seed.sql`, and `data/03_demo_admin.sql` in that order in pgAdmin or DBeaver. From the project folder, set the database URL and start the API:

```powershell
npm ci
$env:DATABASE_URL = "postgres://USER:PASSWORD@localhost:5432/connectiq"
npm start
```

Open [http://localhost:3000](http://localhost:3000). Change `USER` and `PASSWORD` to match your local database. `npm ci` needs internet access to download the locked PostgreSQL driver.

## What the demo does

- Loads the Alex Morgan demo admin profile (seed user 1), profile skills, connection count, and recent mentorship requests from PostgreSQL.
- Starts with a complete sample story: multiple profile skills and interests, mentor offerings, accepted and pending connections, and pending, accepted, declined, and completed mentorship requests in the activity feed.
- Calculates dashboard KPIs from the current database state: profile skills and mentor skills, accepted and pending connections, request status totals, exact qualified mentor count, average match score, and shared-interest matches. The connection bar shows the accepted share of active connections.
- Populates skill chips from the database and shows popular skills using request demand.
- Calls `find_skill_matches()` for mentor discovery. SQL filters active mentors by proficiency, excludes the requester and already accepted connections, and scores proficiency plus shared interests.
- Applies minimum proficiency and shared-interest filters to the database query, and toggles the six highest-ranked matches.
- Displays the score and common interests returned by SQL.
- Sends mentorship requests through the API and persists them in `mentorship_requests`; a duplicate pending request is reported instead of inserted.
- Edits the demo profile and adds or updates skills through PostgreSQL-backed forms.
- Opens the real connection list and expands request activity from database rows.

This is an interview/demo app, not a production service. It uses demo user ID 1 and has no authentication, authorization, rate limiting, or private user data. Do not expose it publicly with real user records.

## API routes

| Method and route | Purpose |
| --- | --- |
| `GET /api/health` | Check API and database connectivity |
| `GET /api/profile?user_id=1` | Profile and engagement counts |
| `GET /api/dashboard?user_id=1&skill_id=17&min_proficiency=3` | Database-derived profile, connection, request, and full match summary metrics |
| `PATCH /api/profile` | Update the demo profile's name, headline, and location |
| `GET /api/skills` | Skill catalog |
| `POST /api/user-skills` | Add or update demo user skill proficiency, years, and mentor status |
| `GET /api/demand` | Top skill-demand rows from `v_skill_demand` |
| `GET /api/matches?requester_id=1&skill_id=17&min_proficiency=4&shared_interests_only=1` | Filtered, ranked mentor matches and shared interests |
| `GET /api/network?user_id=1` | Connections and their statuses |
| `GET /api/activity?user_id=1&limit=50` | Recent mentorship requests received or sent; limit is 1–50 |
| `POST /api/requests` | Insert a pending request for an eligible mentor |

Example request body for `POST /api/requests`:

```json
{
  "requester_id": 1,
  "mentor_id": 42,
  "skill_id": 17,
  "message": "Could we talk about building a product strategy practice?"
}
```

## Project map

| Path | Purpose |
| --- | --- |
| `schema/01_schema.sql` | Normalized tables, constraints, indexes, views, matching function |
| `data/02_seed.sql` | Reproducible sample catalog and population |
| `data/03_demo_admin.sql` | Idempotent demo-admin profile, skills, interests, connections, and request activity |
| `queries/03_business_queries.sql` | Business questions and advanced SQL examples |
| `optimization/04_explain.sql` | `EXPLAIN (ANALYZE, BUFFERS)` examples |
| `docs/erd.md` | Mermaid ER diagram and design notes |
| `server.js` | Small Node HTTP API with parameterized PostgreSQL queries |
| `package.json`, `package-lock.json` | Locked Node API dependency and start command |
| `index.html`, `styles.css`, `app.js` | Responsive dashboard and API client |
| `docker-compose.yml` | Local app and PostgreSQL orchestration |
| `scripts/validate.ps1` | Database-only validation runner |
| `scripts/start-demo.ps1` | Starts Compose, reapplies demo account data, checks health, and opens the dashboard |

## Data model

Users have many skills and interests through associative tables. Proficiency is stored per user-skill row on a constrained 1–5 scale. Mentorship requests reference requester, mentor, and skill roles. Connections are undirected pairs stored in canonical user-ID order. A partial unique index allows only one pending request per requester, mentor, and skill. Status, date, and proficiency checks protect valid states.

The base deterministic seed creates 520 users, 36 skills, 1,560 user-skill relationships, 18 interests, 1,040 user-interest relationships, 260 mentorship requests, and 390 connections. The repeatable demo-admin script adds four skills, three interests, five request events, and two connections for user 1, resulting in 1,564 user-skill relationships, 1,043 user-interest relationships, 265 mentorship requests, and 392 connections on a fresh database. It uses fixed values and arithmetic, not random functions.

See the [ER diagram](docs/erd.md) and run the SQL scripts in order for an SQL-only walkthrough. The business queries demonstrate joins, correlated subqueries, `CASE`, `UNION`, CTEs, a recursive network traversal, window functions, views, and indexes.

## Validation

Run the database-only assertions with `./scripts/validate.ps1` in PowerShell when Docker Desktop is running. It starts a disposable PostgreSQL container, waits for initialization to finish, loads schema and seed files, executes the complete business-query and `EXPLAIN ANALYZE` scripts, checks core seed counts and match availability, then removes the disposable container.

The local Docker flow was run successfully with PostgreSQL 16.16. `/api/health` returned `{"status":"ok","database":"connected"}`; user 1 returned 3 skills and 2 interests; Product Strategy returned 12 mentor matches; and a posted mentorship request returned `pending` and appeared in `/api/activity`. The validation runner completed every business query, both `EXPLAIN ANALYZE` statements, and its count/match assertions. These are local demo checks, not production performance claims. `optimization/04_explain.sql` is for inspecting plans on your own PostgreSQL version and hardware.
