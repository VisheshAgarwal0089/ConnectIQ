-- 1. Mentor discovery: skill providers, interest overlap, score, and stable ranking.
SELECT * FROM find_skill_matches(1, 1, 3) LIMIT 10;

-- 2. Skill demand and supply: LEFT JOIN based view keeps skills with zero activity.
SELECT skill_name, request_count, accepted_count, provider_count,
       rank() OVER (ORDER BY request_count DESC) AS demand_rank
FROM v_skill_demand ORDER BY request_count DESC, skill_name;

-- 3. Users with common interests: self-join and aggregate each undirected pair once.
SELECT a.display_name AS user_a, b.display_name AS user_b, count(*) AS shared_interests
FROM user_interests ai
JOIN user_interests bi ON bi.interest_id = ai.interest_id AND bi.user_id > ai.user_id
JOIN users a ON a.user_id = ai.user_id
JOIN users b ON b.user_id = bi.user_id
GROUP BY a.user_id, a.display_name, b.user_id, b.display_name
HAVING count(*) >= 2 ORDER BY shared_interests DESC, user_a LIMIT 20;

-- 4. Users with no requests sent: correlated NOT EXISTS subquery.
SELECT u.user_id, u.display_name FROM users u
WHERE NOT EXISTS (SELECT 1 FROM mentorship_requests mr WHERE mr.requester_id = u.user_id)
ORDER BY u.user_id LIMIT 20;

-- 5. Per-user engagement report using LEFT JOIN so zero-activity users remain.
SELECT user_id, display_name, skill_count, interest_count, requests_sent, requests_received, connection_count,
       CASE WHEN requests_sent >= 3 THEN 'active requester'
            WHEN connection_count >= 2 THEN 'networked'
            ELSE 'getting started' END AS engagement_segment
FROM v_user_engagement ORDER BY requests_sent DESC, connection_count DESC, user_id LIMIT 25;

-- 6. Top skill within each category: CTE plus RANK and ROW_NUMBER.
WITH skill_stats AS (
    SELECT s.category, s.skill_name, count(mr.request_id) AS requests
    FROM skills s LEFT JOIN mentorship_requests mr ON mr.skill_id = s.skill_id
    GROUP BY s.category, s.skill_name
), ranked AS (
    SELECT *, rank() OVER (PARTITION BY category ORDER BY requests DESC) AS demand_rank,
              row_number() OVER (PARTITION BY category ORDER BY requests DESC, skill_name) AS stable_position
    FROM skill_stats
)
SELECT category, skill_name, requests, demand_rank, stable_position
FROM ranked WHERE stable_position = 1 ORDER BY category;

-- 7. Compare incoming and outgoing request activity with UNION.
SELECT user_id, activity_type, request_count FROM (
    SELECT requester_id AS user_id, 'sent'::text AS activity_type, count(*) AS request_count
    FROM mentorship_requests GROUP BY requester_id
    UNION
    SELECT mentor_id, 'received'::text, count(*) FROM mentorship_requests GROUP BY mentor_id
) activity
ORDER BY request_count DESC, user_id, activity_type LIMIT 30;

-- 8. Request status mix by skill; DENSE_RANK retains tied positions without gaps.
WITH counts AS (
    SELECT s.skill_name, mr.status, count(*) AS total
    FROM mentorship_requests mr JOIN skills s USING (skill_id)
    GROUP BY s.skill_name, mr.status
)
SELECT *, dense_rank() OVER (PARTITION BY status ORDER BY total DESC) AS position
FROM counts ORDER BY status, position, skill_name;

-- 9. Recursive walk of accepted connections from user 1, with cycle prevention.
WITH RECURSIVE network(user_id, depth, path) AS (
    SELECT 1::bigint, 0, ARRAY[1::bigint]
    UNION ALL
    SELECT CASE WHEN c.user_low_id = n.user_id THEN c.user_high_id ELSE c.user_low_id END,
           n.depth + 1,
           n.path || CASE WHEN c.user_low_id = n.user_id THEN c.user_high_id ELSE c.user_low_id END
    FROM network n
    JOIN connections c ON c.status = 'accepted' AND n.user_id IN (c.user_low_id, c.user_high_id)
    WHERE n.depth < 3
      AND NOT (CASE WHEN c.user_low_id = n.user_id THEN c.user_high_id ELSE c.user_low_id END = ANY(n.path))
)
SELECT user_id, min(depth) AS shortest_hops FROM network GROUP BY user_id ORDER BY shortest_hops, user_id;

-- 10. Scalar subquery: skills whose mentor supply exceeds the overall average.
SELECT s.skill_name, count(us.user_id) AS mentors
FROM skills s LEFT JOIN user_skills us ON us.skill_id = s.skill_id AND us.is_mentor
GROUP BY s.skill_id, s.skill_name
HAVING count(us.user_id) > (SELECT avg(mentor_count) FROM (
    SELECT count(*) AS mentor_count FROM user_skills WHERE is_mentor GROUP BY skill_id
) supply)
ORDER BY mentors DESC, s.skill_name;
