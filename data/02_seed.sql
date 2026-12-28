BEGIN;

TRUNCATE connections, mentorship_requests, user_interests, interests, user_skills, skills, users RESTART IDENTITY CASCADE;

INSERT INTO skills(skill_id, skill_name, category) VALUES
(1,'PostgreSQL','Data'),(2,'SQL Analytics','Data'),(3,'Python','Data'),(4,'Machine Learning','Data'),(5,'Data Engineering','Data'),(6,'Data Visualization','Data'),
(7,'Java','Engineering'),(8,'TypeScript','Engineering'),(9,'Distributed Systems','Engineering'),(10,'Cloud Architecture','Engineering'),(11,'Kubernetes','Engineering'),(12,'API Design','Engineering'),
(13,'System Design','Engineering'),(14,'Security Engineering','Engineering'),(15,'DevOps','Engineering'),(16,'Go','Engineering'),(17,'Product Strategy','Product'),(18,'Product Analytics','Product'),
(19,'Roadmapping','Product'),(20,'User Research','Design'),(21,'UX Design','Design'),(22,'Interaction Design','Design'),(23,'Figma','Design'),(24,'Accessibility','Design'),
(25,'Technical Leadership','Leadership'),(26,'People Management','Leadership'),(27,'Communication','Leadership'),(28,'Mentoring','Leadership'),(29,'Agile Delivery','Product'),(30,'Stakeholder Management','Business'),
(31,'Business Analysis','Business'),(32,'Growth Strategy','Business'),(33,'Experimentation','Data'),(34,'Data Governance','Data'),(35,'Mobile Development','Engineering'),(36,'Technical Writing','Business');

INSERT INTO interests(interest_id, interest_name) VALUES
(1,'Open Source'),(2,'Climate Tech'),(3,'Education'),(4,'Health Tech'),(5,'FinTech'),(6,'Developer Tools'),(7,'AI Ethics'),(8,'Public Speaking'),(9,'Startups'),(10,'Design Systems'),(11,'Community Building'),(12,'Civic Technology'),(13,'Research'),(14,'Gaming'),(15,'Sustainability'),(16,'Robotics'),(17,'Digital Privacy'),(18,'Career Growth');

INSERT INTO users(user_id, display_name, email, headline, location, joined_at, is_active)
SELECT n,
       (ARRAY['Avery','Jordan','Morgan','Taylor','Riley','Casey','Jamie','Quinn','Skyler','Cameron','Drew','Reese','Robin','Alex','Sam','Devon','Kai','Parker','Rowan','Emery'])[1 + ((n * 7) % 20)] || ' ' ||
       (ARRAY['Chen','Patel','Rivera','Kim','Singh','Nguyen','Brown','Garcia','Wilson','Shah','Miller','Khan','Davis'])[1 + ((n * 11) % 13)],
       'member' || n || '@connectiq.example',
       (ARRAY['Senior Data Engineer','Product Designer','Platform Engineer','Engineering Manager','Analytics Lead','Product Manager','UX Researcher','Staff Software Engineer'])[1 + ((n * 3) % 8)],
       (ARRAY['New York','London','Toronto','Berlin','Singapore','Austin','Sydney','Amsterdam','Remote'])[1 + ((n * 5) % 9)],
       date '2020-01-01' + ((n * 13) % 2100),
       n % 29 <> 0
FROM generate_series(1,520) AS n;

INSERT INTO user_skills(user_id, skill_id, proficiency, years_experience, is_mentor)
SELECT u, s, (1 + ((u * 3 + s * 2) % 5))::smallint,
       (1 + ((u + s) % 18))::smallint,
       ((u + s) % 3 <> 0)
FROM generate_series(1,520) u
CROSS JOIN LATERAL (VALUES (((u * 7 - 1) % 36) + 1), (((u * 7 + 10) % 36) + 1), (((u * 7 + 21) % 36) + 1)) AS picks(s);

INSERT INTO user_interests(user_id, interest_id)
SELECT u, ((u * 5 - 1) % 18) + 1 FROM generate_series(1,520) u
UNION ALL
SELECT u, ((u * 5 + 6) % 18) + 1 FROM generate_series(1,520) u;

INSERT INTO connections(connection_id, user_low_id, user_high_id, status, created_at)
SELECT n, n, n + 1,
       (ARRAY['accepted','accepted','pending','blocked'])[1 + (n % 4)],
       timestamptz '2023-01-01 12:00:00+00' + n * interval '1 day'
FROM generate_series(1,390) n;

INSERT INTO mentorship_requests(request_id, requester_id, mentor_id, skill_id, status, message, requested_at, responded_at)
SELECT n, requester, mentor, skill,
       status,
       'I would value guidance on applying this skill to a real project and growing my experience.',
       requested_at,
       CASE WHEN status = 'pending' THEN NULL ELSE requested_at + interval '2 days' END
FROM (
    SELECT n,
           ((n * 17 - 1) % 520) + 1 AS requester,
           ((n * 17 + 79) % 520) + 1 AS mentor,
           ((n * 11 - 1) % 36) + 1 AS skill,
           (ARRAY['pending','accepted','declined','completed','cancelled'])[1 + (n % 5)] AS status,
           timestamptz '2024-01-01 12:00:00+00' + n * interval '1 day' AS requested_at
    FROM generate_series(1,260) n
) q;

SELECT setval(pg_get_serial_sequence('skills','skill_id'), (SELECT max(skill_id) FROM skills));
SELECT setval(pg_get_serial_sequence('interests','interest_id'), (SELECT max(interest_id) FROM interests));
SELECT setval(pg_get_serial_sequence('users','user_id'), (SELECT max(user_id) FROM users));
SELECT setval(pg_get_serial_sequence('connections','connection_id'), (SELECT max(connection_id) FROM connections));
SELECT setval(pg_get_serial_sequence('mentorship_requests','request_id'), (SELECT max(request_id) FROM mentorship_requests));

COMMIT;
