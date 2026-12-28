# App walkthrough

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as Browser UI
    participant API as Node API
    participant DB as PostgreSQL
    Visitor->>UI: Choose a skill
    UI->>API: GET /api/matches?requester_id=1&skill_id=...
    API->>DB: SELECT from find_skill_matches(...)
    DB-->>API: Ranked mentors, proficiency, shared interests
    API-->>UI: JSON match rows
    UI-->>Visitor: Ranked mentor cards
    Visitor->>UI: Request an introduction
    UI->>API: POST /api/requests
    API->>DB: INSERT pending mentorship request
    DB-->>API: New request ID and status
    API-->>UI: 201 response
    UI-->>Visitor: Request saved confirmation
```

## Demo flow

The dashboard uses seed user `1` (Alex Morgan, the sample administrator persona) as the requester. The demo-admin seed adds profile skills and interests, connections in accepted and pending states, and mentorship requests in several lifecycle states so the dashboard is populated on first launch. Skill catalog and demand chips come from PostgreSQL. Selecting a skill asks the API for matches; the API calls the database function instead of recalculating match scores in JavaScript. The filters pass a minimum proficiency and optional shared-interest requirement to SQL. The cards show the returned score, requested skill, and common interests. Request submission inserts a pending row, and the activity panel rereads that row from PostgreSQL. Profile, skill, and connection dialogs use dedicated database-backed routes.

## Interview talking points

- The schema resolves user-to-skill and user-to-interest many-to-many relationships with composite-key junction tables.
- Skill proficiency and mentor eligibility are properties of a user's skill relationship.
- The matching function applies a minimum proficiency, requires mentor eligibility, excludes self and accepted connections, then combines proficiency (70%) and normalized shared interests (30%).
- Connection endpoints are canonicalized, so an undirected pair is represented once.
- A partial unique index prevents duplicate pending mentorship requests for the same requester, mentor, and skill.
- The API uses parameterized statements. PostgreSQL owns ranking and reporting; Node serves the UI and JSON.

## Current demo boundary

This project uses a fixed demo user ID and has no authentication or access control. “Sample admin” describes the seeded demo persona only; it does not grant administrative permissions. The sample is for local portfolio demonstrations only. A production system would need authenticated identity, authorization checks, request throttling, secret management, and operational monitoring before handling real people or being exposed publicly.
