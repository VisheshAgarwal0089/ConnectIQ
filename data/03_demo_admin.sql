-- Enrich user 1 as a deterministic, ready-to-demo sample administrator.
-- This is a demo persona only; it does not grant application permissions.
BEGIN;

UPDATE users
SET display_name = 'Alex Morgan',
    email = 'admin@connectiq.demo',
    headline = 'ConnectIQ Demo Administrator',
    location = 'Remote'
WHERE user_id = 1;

INSERT INTO user_skills(user_id, skill_id, proficiency, years_experience, is_mentor) VALUES
    (1, 1, 5, 8, true),
    (1, 17, 5, 7, true),
    (1, 25, 4, 10, true),
    (1, 27, 5, 9, true)
ON CONFLICT (user_id, skill_id) DO UPDATE
SET proficiency = EXCLUDED.proficiency,
    years_experience = EXCLUDED.years_experience,
    is_mentor = EXCLUDED.is_mentor;

INSERT INTO user_interests(user_id, interest_id) VALUES
    (1, 1), (1, 11), (1, 18)
ON CONFLICT (user_id, interest_id) DO NOTHING;

INSERT INTO connections(user_low_id, user_high_id, status, created_at) VALUES
    (1, 3, 'pending', timestamptz '2025-09-10 12:00:00+00'),
    (1, 4, 'accepted', timestamptz '2025-10-05 12:00:00+00')
ON CONFLICT (user_low_id, user_high_id) DO NOTHING;

INSERT INTO mentorship_requests(requester_id, mentor_id, skill_id, status, message, requested_at, responded_at) VALUES
    (1, 330, 17, 'pending',   'Could we discuss your Product Strategy experience?', timestamptz '2026-11-10 12:00:00+00', NULL),
    (1, 510, 17, 'accepted',  'Could we discuss your Product Strategy experience?', timestamptz '2025-12-01 12:00:00+00', timestamptz '2025-12-03 12:00:00+00'),
    (1, 78,  17, 'completed', 'Could we discuss your Product Strategy experience?', timestamptz '2025-10-01 12:00:00+00', timestamptz '2025-10-03 12:00:00+00'),
    (23,  1, 17, 'accepted',  'Could you share your Product Strategy experience?',  timestamptz '2025-11-01 12:00:00+00', timestamptz '2025-11-04 12:00:00+00'),
    (383, 1, 17, 'declined',  'Could you share your Product Strategy experience?',  timestamptz '2025-09-01 12:00:00+00', timestamptz '2025-09-03 12:00:00+00')
ON CONFLICT DO NOTHING;

COMMIT;
