# ConnectIQ: SQL-First Skill Matching

ConnectIQ is a PostgreSQL portfolio project for discovering professional mentors and peers from verified skill and interest overlap. The database is the application: normalized tables hold the source of truth, views and functions package common reads, and business questions are answered in SQL.

## UI preview

Open [`index.html`](index.html) in a browser to see the responsive product concept: discovery cards, skill filters, activity, and engagement summaries. The page is a static presentation demo with illustrative profiles and local interactions; it does not connect to PostgreSQL or send real mentorship requests. The database scripts remain the functional core of this portfolio project.

## Project map

| Path | Purpose |
| --- | --- |
| `schema/01_schema.sql` | Tables, keys, checks, indexes, views, matching function |
| `data/02_seed.sql` | Deterministic catalog and generated sample population |
| `queries/03_business_queries.sql` | Documented discovery, reporting, and graph queries |
| `optimization/04_explain.sql` | Reproducible `EXPLAIN (ANALYZE, BUFFERS)` examples |
| `docs/erd.md` | Mermaid ER diagram and design notes |
| `scripts/validate.ps1` | Disposable PostgreSQL Docker validation runner |
| `index.html`, `styles.css`, `app.js` | Static responsive product preview |

## Setup

Requires PostgreSQL 14+ (or Docker Desktop with its Linux engine running). In pgAdmin or DBeaver, create/connect to an empty database and run the numbered SQL files in order: `schema/01_schema.sql`, `data/02_seed.sql`, then `queries/03_business_queries.sql` as needed. Run the optimization script after loading seed data. Schema and seed scripts are transactional and can be rerun on a clean database.

For an isolated Docker check from PowerShell:

```powershell
./scripts/validate.ps1
```

The script starts a temporary PostgreSQL 16 container, runs schema and seed scripts, executes query assertions, and removes the container on completion. It needs a working Docker engine and may need permission to pull the PostgreSQL image.

## Data model and design

Users have many skills and interests through associative tables. Proficiency is stored per user-skill row, with a constrained 1–5 scale. Mentorship requests reference a requester, a desired mentor, and a skill; connections are undirected pairs stored in canonical user-id order. A unique pair constraint prevents duplicate connections, while a partial unique index permits only one pending request for each requester/mentor/skill combination. Status and date checks keep lifecycle data valid.

Seed generation uses fixed arithmetic and explicit catalogs, with no random functions. It creates 520 users, 36 skills, 1,560 user-skill rows, 18 interests, 1,040 user-interest rows, 260 mentorship requests, and 390 connections. Re-running the seed file replaces data in dependency order and produces the same rows.

## Matching

`find_skill_matches(requester_id, skill_id, minimum_proficiency)` returns candidates who offer the requested skill, excluding the requester and existing connection pairs. Scores combine proficiency (70%) and interest overlap (30%); results include a deterministic tie-break order. Interests are used as a secondary signal and do not substitute for the requested skill. See the query file for common-interest and ranking variants.

## SQL coverage

The examples cover filtering, sorting, aggregates, inner and left joins, a self-join for user pairs, scalar and correlated subqueries, `CASE`, `UNION`, ordinary and recursive CTEs, `RANK`, `DENSE_RANK`, `ROW_NUMBER`, views, a set-returning function, indexes, and `EXPLAIN ANALYZE`.

## ER diagram

See [docs/erd.md](docs/erd.md).

## Sample findings

The seed is deliberately constructed to be useful for repeatable demonstrations: every user has three skills and two interests; each skill has many providers; every mentorship request points to users and a valid skill; and the connection graph contains multiple statuses. Run the queries against PostgreSQL to obtain exact counts and ranked results. This repository does not include hand-entered execution outputs: none have been captured in this environment, so the SQL includes checks rather than fabricated performance or result claims.

## Validation status

The SQL is written for PostgreSQL 14+. Validation could not be run in the authoring environment because neither `psql` nor a running Docker engine was available. Use the included runner or execute the scripts in pgAdmin/DBeaver to validate on your installation.
