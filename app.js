const demoUserId = 1;
const list = document.querySelector('#peopleList');
const toast = document.querySelector('#toast');
const searchInput = document.querySelector('#skillSearch');
let skills = [];
let selectedSkill = null;
let matches = [];
let activeFilter = 'all';

async function api(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
  return payload;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderSkills() {
  const chips = document.querySelector('#skillChips');
  const featured = skills.find(skill => skill.skill_name.toLowerCase() === 'product strategy') || skills[0];
  if (!selectedSkill) selectedSkill = featured;
  const popular = [...skills].sort((a, b) => Number(b.request_count || 0) - Number(a.request_count || 0) || a.skill_name.localeCompare(b.skill_name));
  const shown = [featured, ...popular.filter(skill => Number(skill.skill_id) !== Number(featured.skill_id))].slice(0, 4);
  chips.innerHTML = shown.map(skill => `<button class="skill-chip${Number(skill.skill_id) === Number(selectedSkill.skill_id) ? ' selected' : ''}" data-skill-id="${skill.skill_id}">${escapeHtml(skill.skill_name)}</button>`).join('');
  chips.querySelectorAll('.skill-chip').forEach(button => button.addEventListener('click', () => selectSkill(Number(button.dataset.skillId))));
}

function renderMatches() {
  const filtered = activeFilter === 'top' ? matches.filter(person => Number(person.match_score) >= 90) : matches;
  document.querySelector('#matchCount').textContent = filtered.length;
  document.querySelector('#matchTabCount').textContent = filtered.length;
  document.querySelector('#matchAvatars').innerHTML = filtered.slice(0, 3).map((person, index) => `<span class="avatar ${['ava-lilac','ava-peach','ava-blue'][index]}" title="${escapeHtml(person.candidate_name)}">${initials(person.candidate_name)}</span>`).join('');
  if (!filtered.length) {
    list.innerHTML = '<div class="empty-state"><b>No mentor matches found</b>Choose another skill to see more people.</div>';
    return;
  }
  list.innerHTML = filtered.map((person, index) => {
    const tags = [selectedSkill?.skill_name, ...(person.shared_topics ? person.shared_topics.split(' · ') : [])].filter(Boolean);
    const score = Number(person.match_score).toFixed(0);
    const role = escapeHtml(person.headline || 'ConnectIQ member');
    const location = escapeHtml(person.location || 'Location not set');
    const topics = escapeHtml(person.shared_topics || 'Skill match');
    return `<article class="person-card">
      <span class="avatar ${['ava-peach','ava-lilac','ava-blue','ava-green'][index % 4]}">${initials(person.candidate_name)}</span>
      <div class="person-main"><div class="person-name"><strong>${escapeHtml(person.candidate_name)}</strong><span class="verified" title="Active ConnectIQ member">✓</span></div>
        <div class="person-role">${role}</div><div class="person-meta">${location}<span>·</span>${Number(person.years_experience)} years in this skill</div>
        <div class="match-label">${topics}</div><div class="skill-tags">${tags.map((tag, tagIndex) => `<span class="skill-tag ${tagIndex === 0 ? 'primary' : ''}">${escapeHtml(tag)}</span>`).join('')}</div>
      </div><div class="person-actions"><span class="match-score">${score}% match</span><button class="connect-button" data-mentor-id="${person.candidate_id}">Request intro ↗</button></div>
    </article>`;
  }).join('');
  list.querySelectorAll('.connect-button').forEach(button => button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api('/api/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requester_id: demoUserId, mentor_id: Number(button.dataset.mentorId), skill_id: selectedSkill.skill_id }) });
      button.textContent = 'Request sent ✓';
      showToast('Mentorship request saved to PostgreSQL');
      await loadActivity();
    } catch (error) {
      button.disabled = false;
      showToast(error.message);
    }
  }));
}

async function selectSkill(skillId) {
  selectedSkill = skills.find(skill => Number(skill.skill_id) === Number(skillId));
  if (!selectedSkill) return;
  searchInput.value = selectedSkill.skill_name;
  renderSkills();
  list.innerHTML = '<div class="empty-state"><b>Finding mentors…</b>PostgreSQL is ranking skills and shared interests.</div>';
  try {
    matches = await api(`/api/matches?requester_id=${demoUserId}&skill_id=${selectedSkill.skill_id}`);
    renderMatches();
  } catch (error) {
    list.innerHTML = `<div class="empty-state"><b>Could not load matches</b>${escapeHtml(error.message)}</div>`;
  }
}

async function loadActivity() {
  const activity = await api(`/api/activity?user_id=${demoUserId}`);
  const root = document.querySelector('#activityList');
  if (!activity.length) {
    root.innerHTML = '<div class="empty-state"><b>Your network is getting started</b>Mentorship activity will show here.</div>';
    return;
  }
  root.innerHTML = activity.map((item, index) => {
    const verb = item.direction === 'sent' ? 'You sent a request to' : 'You received a request from';
    const state = item.status === 'accepted' ? 'accepted' : item.status === 'pending' ? 'pending' : item.status;
    return `<div class="activity-item"><span class="activity-avatar ${['ava-peach','ava-blue','ava-lilac','ava-green'][index % 4]}">${initials(item.other_user)}</span><div><p><strong>${escapeHtml(item.other_user)}</strong> · ${verb} <span class="activity-state">${escapeHtml(state)}</span></p><small>${escapeHtml(item.skill_name)} · ${new Date(item.requested_at).toLocaleDateString()}</small></div>${item.status === 'accepted' ? '<span class="activity-check">✓</span>' : ''}</div>`;
  }).join('');
}

async function loadProfile() {
  const profile = await api(`/api/profile?user_id=${demoUserId}`);
  const nameParts = profile.display_name.split(/\s+/);
  const greeting = nameParts[0];
  const shortName = nameParts.slice(0, 2).join(' ');
  document.querySelector('#greetingName').textContent = greeting;
  document.querySelector('#profileName').textContent = shortName;
  document.querySelector('#profileHeadline').textContent = profile.headline;
  document.querySelectorAll('.avatar-me').forEach(avatar => avatar.textContent = initials(profile.display_name));
  document.querySelector('#skillCount').textContent = profile.skill_count;
  document.querySelector('#connectionCount').textContent = profile.connection_count;
  document.querySelector('#connectionProgress').style.width = `${Math.min(100, Number(profile.connection_count) * 12)}%`;
}

async function start() {
  try {
    const [profile, catalog, demand] = await Promise.all([
      api(`/api/profile?user_id=${demoUserId}`), api('/api/skills'), api('/api/demand')
    ]);
    const demandById = new Map(demand.map(row => [Number(row.skill_id), Number(row.request_count)]));
    skills = catalog.map(skill => ({ ...skill, request_count: demandById.get(Number(skill.skill_id)) || 0 }));
    const nameParts = profile.display_name.split(/\s+/);
    document.querySelector('#greetingName').textContent = nameParts[0];
    document.querySelector('#profileName').textContent = nameParts.slice(0, 2).join(' ');
    document.querySelector('#profileHeadline').textContent = profile.headline;
    document.querySelectorAll('.avatar-me').forEach(avatar => avatar.textContent = initials(profile.display_name));
    document.querySelector('#skillCount').textContent = profile.skill_count;
    document.querySelector('#connectionCount').textContent = profile.connection_count;
    document.querySelector('#connectionProgress').style.width = `${Math.min(100, Number(profile.connection_count) * 12)}%`;
    renderSkills();
    await Promise.all([selectSkill(selectedSkill.skill_id), loadActivity()]);
  } catch (error) {
    list.innerHTML = `<div class="empty-state"><b>ConnectIQ could not reach PostgreSQL</b>${escapeHtml(error.message)}<br>Start the app with <code>docker compose up</code>, then refresh.</div>`;
    showToast('Database connection unavailable');
  }
}

document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(item => item.classList.remove('active'));
  tab.classList.add('active');
  activeFilter = tab.dataset.filter;
  renderMatches();
}));

searchInput.addEventListener('input', () => {
  const search = searchInput.value.trim().toLowerCase();
  const result = skills.find(skill => skill.skill_name.toLowerCase() === search) || skills.find(skill => search && skill.skill_name.toLowerCase().includes(search));
  if (result) {
    selectedSkill = result;
    renderSkills();
  }
});
searchInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    const search = searchInput.value.trim().toLowerCase();
    const result = skills.find(skill => skill.skill_name.toLowerCase() === search) || skills.find(skill => skill.skill_name.toLowerCase().includes(search));
    if (result) selectSkill(result.skill_id);
    else showToast('Pick a skill from the PostgreSQL skill catalog');
  }
});

document.querySelector('#searchButton').addEventListener('click', () => {
  const search = searchInput.value.trim().toLowerCase();
  const result = skills.find(skill => skill.skill_name.toLowerCase() === search) || selectedSkill;
  if (result) selectSkill(result.skill_id);
  else showToast('Choose a skill from the catalog first');
});
document.querySelector('#viewAll').addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(item => item.classList.remove('active'));
  document.querySelector('[data-filter="all"]').classList.add('active');
  activeFilter = 'all';
  renderMatches();
});
document.querySelector('#filters').addEventListener('click', () => showToast('Matches are ranked in PostgreSQL by skill proficiency and shared interests'));
document.querySelector('#editProfile').addEventListener('click', () => showToast('Demo profile is seeded as user 1 in PostgreSQL'));
document.querySelector('#allActivity').addEventListener('click', () => showToast('Activity is read directly from mentorship_requests'));
document.querySelector('#addSkills').addEventListener('click', event => { event.preventDefault(); showToast('Edit user_skills in PostgreSQL to change this demo profile'); });

start();
