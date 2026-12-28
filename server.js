const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

const port = Number(process.env.PORT || 3000);
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://connectiq:connectiq@localhost:5432/connectiq' });
const root = __dirname;
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']]
]);

function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 8_192) {
        reject(new Error('Request body is too large.'));
        request.destroy();
      }
    });
    request.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(new Error('Request body must be valid JSON.')); }
    });
    request.on('error', reject);
  });
}

async function handleApi(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/health') {
    await pool.query('SELECT 1');
    return sendJson(response, 200, { status: 'ok', database: 'connected' });
  }

  if (request.method === 'GET' && url.pathname === '/api/skills') {
    const { rows } = await pool.query('SELECT skill_id, skill_name, category FROM skills ORDER BY skill_name');
    return sendJson(response, 200, rows);
  }

  if (request.method === 'POST' && url.pathname === '/api/user-skills') {
    const body = await readBody(request);
    const userId = Number(body.user_id || 1);
    const skillId = Number(body.skill_id);
    const proficiency = Number(body.proficiency);
    const yearsExperience = Number(body.years_experience);
    const isMentor = body.is_mentor === true;
    if (userId !== 1 || !Number.isInteger(skillId) || skillId < 1) return sendJson(response, 400, { error: 'This demo can update sample user 1 with a valid skill ID.' });
    if (!Number.isInteger(proficiency) || proficiency < 1 || proficiency > 5) return sendJson(response, 400, { error: 'Proficiency must be from 1 to 5.' });
    if (!Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 50) return sendJson(response, 400, { error: 'Years of experience must be from 0 to 50.' });
    const { rows } = await pool.query(
      `INSERT INTO user_skills(user_id, skill_id, proficiency, years_experience, is_mentor)
       SELECT $1, $2, $3, $4, $5
        WHERE EXISTS (SELECT 1 FROM users WHERE user_id = $1 AND is_active)
          AND EXISTS (SELECT 1 FROM skills WHERE skill_id = $2)
       ON CONFLICT (user_id, skill_id) DO UPDATE
         SET proficiency = EXCLUDED.proficiency,
             years_experience = EXCLUDED.years_experience,
             is_mentor = EXCLUDED.is_mentor
       RETURNING user_id, skill_id, proficiency, years_experience, is_mentor`,
      [userId, skillId, proficiency, yearsExperience, isMentor]);
    if (!rows[0]) return sendJson(response, 404, { error: 'Active profile or skill was not found.' });
    return sendJson(response, 200, rows[0]);
  }

  if (request.method === 'GET' && url.pathname === '/api/profile') {
    const userId = Number(url.searchParams.get('user_id') || 1);
    if (!Number.isInteger(userId) || userId < 1) return sendJson(response, 400, { error: 'user_id must be a positive integer.' });
    const { rows } = await pool.query(
      `SELECT u.user_id, u.display_name, u.headline, u.location,
              e.skill_count, e.interest_count, e.requests_sent, e.requests_received, e.connection_count
         FROM users u JOIN v_user_engagement e USING (user_id)
        WHERE u.user_id = $1 AND u.is_active`, [userId]);
    if (!rows[0]) return sendJson(response, 404, { error: 'Active profile not found.' });
    return sendJson(response, 200, rows[0]);
  }

  if (request.method === 'GET' && url.pathname === '/api/dashboard') {
    const userId = Number(url.searchParams.get('user_id') || 1);
    const skillId = Number(url.searchParams.get('skill_id') || 1);
    const minimumProficiency = Number(url.searchParams.get('min_proficiency') || 3);
    const sharedInterestsOnly = url.searchParams.get('shared_interests_only') === '1';
    if (![userId, skillId, minimumProficiency].every(Number.isInteger) || userId < 1 || skillId < 1 || minimumProficiency < 1 || minimumProficiency > 5) {
      return sendJson(response, 400, { error: 'User and skill IDs must be positive integers; min_proficiency must be 1–5.' });
    }
    const { rows } = await pool.query(
      `WITH match_rows AS (
         SELECT * FROM find_skill_matches($1, $2, $3)
       ), match_summary AS (
         SELECT count(*)::bigint AS match_count,
                coalesce(round(avg(match_score), 1), 0) AS average_match_score,
                coalesce(max(match_score), 0) AS top_match_score,
                count(*) FILTER (WHERE shared_interests > 0)::bigint AS shared_interest_matches
           FROM match_rows
          WHERE NOT $4::boolean OR shared_interests > 0
       ), request_summary AS (
         SELECT count(*) FILTER (WHERE status = 'pending')::bigint AS pending_requests,
                count(*) FILTER (WHERE status = 'accepted')::bigint AS accepted_requests,
                count(*) FILTER (WHERE status = 'completed')::bigint AS completed_requests,
                count(*) FILTER (WHERE status = 'declined')::bigint AS declined_requests
           FROM mentorship_requests
          WHERE requester_id = $1 OR mentor_id = $1
       ), connection_summary AS (
         SELECT count(*) FILTER (WHERE status IN ('pending','accepted'))::bigint AS connection_count,
                count(*) FILTER (WHERE status = 'accepted')::bigint AS accepted_connections,
                count(*) FILTER (WHERE status = 'pending')::bigint AS pending_connections
           FROM connections
          WHERE user_low_id = $1 OR user_high_id = $1
       )
       SELECT u.user_id, u.display_name, e.skill_count, e.interest_count,
              (SELECT count(*)::bigint FROM user_skills us WHERE us.user_id = u.user_id AND us.is_mentor) AS mentor_skill_count,
              ms.match_count, ms.average_match_score, ms.top_match_score, ms.shared_interest_matches,
              rs.pending_requests, rs.accepted_requests, rs.completed_requests, rs.declined_requests,
              cs.connection_count, cs.accepted_connections, cs.pending_connections
         FROM users u
         JOIN v_user_engagement e USING (user_id)
         CROSS JOIN match_summary ms
         CROSS JOIN request_summary rs
         CROSS JOIN connection_summary cs
        WHERE u.user_id = $1 AND u.is_active`,
      [userId, skillId, minimumProficiency, sharedInterestsOnly]);
    if (!rows[0]) return sendJson(response, 404, { error: 'Active profile not found.' });
    return sendJson(response, 200, rows[0]);
  }

  if (request.method === 'PATCH' && url.pathname === '/api/profile') {
    const body = await readBody(request);
    const userId = Number(body.user_id || 1);
    const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : '';
    const headline = typeof body.headline === 'string' ? body.headline.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    if (!Number.isInteger(userId) || userId !== 1) return sendJson(response, 400, { error: 'This demo can update only sample user 1.' });
    if (displayName.length < 2 || displayName.length > 100) return sendJson(response, 400, { error: 'Name must be between 2 and 100 characters.' });
    if (headline.length < 3 || headline.length > 160) return sendJson(response, 400, { error: 'Headline must be between 3 and 160 characters.' });
    if (location.length < 2 || location.length > 100) return sendJson(response, 400, { error: 'Location must be between 2 and 100 characters.' });
    const { rows } = await pool.query(
      `UPDATE users SET display_name = $1, headline = $2, location = $3
        WHERE user_id = $4 AND is_active
        RETURNING user_id, display_name, headline, location`, [displayName, headline, location, userId]);
    if (!rows[0]) return sendJson(response, 404, { error: 'Active profile not found.' });
    return sendJson(response, 200, rows[0]);
  }

  if (request.method === 'GET' && url.pathname === '/api/matches') {
    const requesterId = Number(url.searchParams.get('requester_id') || 1);
    const skillId = Number(url.searchParams.get('skill_id') || 1);
    const minimumProficiency = Number(url.searchParams.get('min_proficiency') || 3);
    const sharedInterestsOnly = url.searchParams.get('shared_interests_only') === '1';
    if (![requesterId, skillId].every(Number.isInteger) || requesterId < 1 || skillId < 1 || !Number.isInteger(minimumProficiency) || minimumProficiency < 1 || minimumProficiency > 5) {
      return sendJson(response, 400, { error: 'User and skill IDs must be positive integers; min_proficiency must be 1–5.' });
    }
    const { rows } = await pool.query(
      `SELECT fm.candidate_id, fm.candidate_name, fm.proficiency, fm.shared_interests, fm.match_score,
              u.headline, u.location, us.years_experience,
              coalesce(shared.names, '') AS shared_topics
         FROM find_skill_matches($1, $2, $3) fm
         JOIN users u ON u.user_id = fm.candidate_id
         JOIN user_skills us ON us.user_id = fm.candidate_id AND us.skill_id = $2
         LEFT JOIN LATERAL (
           SELECT string_agg(i.interest_name, ' · ' ORDER BY i.interest_name) AS names
             FROM user_interests candidate_interest
             JOIN user_interests requester_interest USING (interest_id)
             JOIN interests i USING (interest_id)
            WHERE candidate_interest.user_id = fm.candidate_id AND requester_interest.user_id = $1
         ) shared ON true
        WHERE NOT $4::boolean OR fm.shared_interests > 0
        ORDER BY fm.match_score DESC, fm.proficiency DESC, fm.candidate_id
        LIMIT 50`, [requesterId, skillId, minimumProficiency, sharedInterestsOnly]);
    return sendJson(response, 200, rows);
  }

  if (request.method === 'GET' && url.pathname === '/api/network') {
    const userId = Number(url.searchParams.get('user_id') || 1);
    if (!Number.isInteger(userId) || userId < 1) return sendJson(response, 400, { error: 'user_id must be a positive integer.' });
    const { rows } = await pool.query(
      `SELECT c.connection_id, c.status, c.created_at,
              other_user.user_id AS other_user_id, other_user.display_name, other_user.headline, other_user.location
         FROM connections c
         JOIN users other_user ON other_user.user_id = CASE WHEN c.user_low_id = $1 THEN c.user_high_id ELSE c.user_low_id END
        WHERE $1 IN (c.user_low_id, c.user_high_id)
        ORDER BY CASE c.status WHEN 'accepted' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,
                 other_user.display_name
        LIMIT 50`, [userId]);
    return sendJson(response, 200, rows);
  }

  if (request.method === 'GET' && url.pathname === '/api/activity') {
    const userId = Number(url.searchParams.get('user_id') || 1);
    if (!Number.isInteger(userId) || userId < 1) return sendJson(response, 400, { error: 'user_id must be a positive integer.' });
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 4)));
    if (!Number.isInteger(limit)) return sendJson(response, 400, { error: 'limit must be an integer from 1 to 50.' });
    const { rows } = await pool.query(
      `SELECT mr.request_id, mr.status, mr.requested_at,
              s.skill_name,
              CASE WHEN mr.requester_id = $1 THEN 'sent' ELSE 'received' END AS direction,
              other_user.display_name AS other_user
         FROM mentorship_requests mr
         JOIN skills s USING (skill_id)
         JOIN users other_user ON other_user.user_id = CASE WHEN mr.requester_id = $1 THEN mr.mentor_id ELSE mr.requester_id END
        WHERE mr.requester_id = $1 OR mr.mentor_id = $1
        ORDER BY mr.requested_at DESC, mr.request_id DESC
        LIMIT $2`, [userId, limit]);
    return sendJson(response, 200, rows);
  }

  if (request.method === 'GET' && url.pathname === '/api/demand') {
    const { rows } = await pool.query(
      `SELECT skill_id, skill_name, category, request_count, accepted_count, provider_count
         FROM v_skill_demand ORDER BY request_count DESC, skill_name LIMIT 8`);
    return sendJson(response, 200, rows);
  }

  if (request.method === 'POST' && url.pathname === '/api/requests') {
    const body = await readBody(request);
    const requesterId = Number(body.requester_id || 1);
    const mentorId = Number(body.mentor_id);
    const skillId = Number(body.skill_id);
    const message = typeof body.message === 'string' ? body.message.trim() : 'I would value guidance on this skill and a chance to learn from your experience.';
    if (![requesterId, mentorId, skillId].every(Number.isInteger) || requesterId < 1 || mentorId < 1 || skillId < 1 || requesterId === mentorId) {
      return sendJson(response, 400, { error: 'Requester, mentor, and skill must be valid different IDs.' });
    }
    if (message.length < 10 || message.length > 500) return sendJson(response, 400, { error: 'Message must be between 10 and 500 characters.' });
    const { rows } = await pool.query(
      `INSERT INTO mentorship_requests(requester_id, mentor_id, skill_id, status, message, requested_at)
       SELECT $1, $2, $3, 'pending', $4, now()
        WHERE EXISTS (SELECT 1 FROM user_skills us JOIN users u USING (user_id)
                      WHERE us.user_id = $2 AND us.skill_id = $3 AND us.is_mentor AND u.is_active)
          AND EXISTS (SELECT 1 FROM users requester WHERE requester.user_id = $1 AND requester.is_active)
       RETURNING request_id, status, requested_at`, [requesterId, mentorId, skillId, message]);
    if (!rows[0]) return sendJson(response, 404, { error: 'That active user is not offering this skill as a mentor.' });
    return sendJson(response, 201, rows[0]);
  }

  return sendJson(response, 404, { error: 'API route not found.' });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(request, response, url);
    const file = staticFiles.get(url.pathname);
    if (!file || request.method !== 'GET') return sendJson(response, 404, { error: 'Not found.' });
    const content = await fs.promises.readFile(path.join(root, file[0]));
    response.writeHead(200, { 'content-type': file[1], 'x-content-type-options': 'nosniff' });
    response.end(content);
  } catch (error) {
    if (error.code === '23505') return sendJson(response, 409, { error: 'There is already a pending request for this mentor and skill.' });
    if (error.code === '23503') return sendJson(response, 404, { error: 'The selected user or skill does not exist.' });
    if (!response.headersSent) sendJson(response, error.message === 'Request body must be valid JSON.' ? 400 : 500, { error: error.message });
    else response.destroy();
  }
});

server.listen(port, () => console.log(`ConnectIQ listening on http://localhost:${port}`));
async function shutdown() {
  server.close();
  await pool.end();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
