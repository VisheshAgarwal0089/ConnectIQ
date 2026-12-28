-- Run after schema and seed. Compare plans on your own PostgreSQL version and hardware.
ANALYZE users;
ANALYZE user_skills;
ANALYZE user_interests;
ANALYZE mentorship_requests;

EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT u.user_id, u.display_name, us.proficiency
FROM user_skills us
JOIN users u USING (user_id)
WHERE us.skill_id = 1 AND us.is_mentor AND us.proficiency >= 4
ORDER BY us.proficiency DESC, u.user_id
LIMIT 20;

EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT requester_id, count(*)
FROM mentorship_requests
WHERE mentor_id = 25 AND status = 'accepted'
GROUP BY requester_id;

-- Index rationale: ix_user_skills_mentor matches skill_id/proficiency filtering for mentor discovery;
-- ix_requests_mentor_status_date supports mentor/status reports. Planner choices vary by data size.
