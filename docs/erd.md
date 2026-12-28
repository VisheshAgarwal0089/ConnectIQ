# ConnectIQ ER diagram

```mermaid
erDiagram
    USERS ||--o{ USER_SKILLS : has
    SKILLS ||--o{ USER_SKILLS : describes
    USERS ||--o{ USER_INTERESTS : has
    INTERESTS ||--o{ USER_INTERESTS : describes
    USERS ||--o{ MENTORSHIP_REQUESTS : requests
    USERS ||--o{ MENTORSHIP_REQUESTS : mentors
    SKILLS ||--o{ MENTORSHIP_REQUESTS : concerns
    USERS ||--o{ CONNECTIONS : lower_endpoint
    USERS ||--o{ CONNECTIONS : higher_endpoint

    USERS {
      bigint user_id PK
      text email UK
      text display_name
      text headline
      text location
      date joined_at
      boolean is_active
    }
    SKILLS {
      bigint skill_id PK
      text skill_name UK
      text category
    }
    USER_SKILLS {
      bigint user_id PK, FK
      bigint skill_id PK, FK
      smallint proficiency
      smallint years_experience
      boolean is_mentor
    }
    INTERESTS {
      bigint interest_id PK
      text interest_name UK
    }
    USER_INTERESTS {
      bigint user_id PK, FK
      bigint interest_id PK, FK
    }
    MENTORSHIP_REQUESTS {
      bigint request_id PK
      bigint requester_id FK
      bigint mentor_id FK
      bigint skill_id FK
      text status
      timestamptz requested_at
      timestamptz responded_at
    }
    CONNECTIONS {
      bigint connection_id PK
      bigint user_low_id FK
      bigint user_high_id FK
      text status
      timestamptz created_at
    }
```

Associative tables resolve the two many-to-many relationships and keep skill-specific facts on the relationship. Connections use sorted endpoints, making an undirected pair unique and easy to check. Mentorship requests remain directed because requester and mentor roles differ. Statuses are constrained, and a partial unique index prevents duplicate pending requests for the same directed user/skill triple.
