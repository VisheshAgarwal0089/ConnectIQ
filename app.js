const demoUserId = 1;
const list = document.querySelector('#peopleList');
const toast = document.querySelector('#toast');
const searchInput = document.querySelector('#skillSearch');
const profileDialog = document.querySelector('#profileDialog');
const skillDialog = document.querySelector('#skillDialog');
const filterDialog = document.querySelector('#filterDialog');
const networkDialog = document.querySelector('#networkDialog');
let skills = [];
let selectedSkill = null;
let matches = [];
let activeFilter = 'all';
let minProficiency = 3;
let sharedInterestsOnly = false;
let showAllActivity = false;
let currentProfile = null;
let dashboardMetrics = null;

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

function renderProfile(profile) {
  currentProfile = profile;
  const nameParts = profile.display_name.split(/\s+/);
  document.querySelector('#greetingName').textContent = nameParts[0];
  document.querySelector('#profileName').textContent = nameParts.slice(0, 2).join(' ');
  document.querySelector('#profileHeadline').textContent = profile.headline;
  document.querySelectorAll('.avatar-me').forEach(avatar => avatar.textContent = initials(profile.display_name));
  document.querySelector('#skillCount').textContent = profile.skill_count;
  document.querySelector('#connectionCount').textContent = profile.connection_count;
  document.querySelector('#skillBreakdown').textContent = `${profile.interest_count} interests on your profile`;
}

function renderDashboardMetrics(metrics) {
  dashboardMetrics = metrics;
  document.querySelector('#skillCount').textContent = metrics.skill_count;
  document.querySelector('#skillBreakdown').textContent = `${metrics.interest_count} interests · ${metrics.mentor_skill_count} mentor skill${Number(metrics.mentor_skill_count) === 1 ? '' : 's'}`;
  document.querySelector('#connectionCount').textContent = metrics.connection_count;
  document.querySelector('#connectionBreakdown').textContent = `${metrics.accepted_connections} accepted · ${metrics.pending_connections} pending`;
  const acceptedShare = Number(metrics.connection_count) ? Number(metrics.accepted_connections) / Number(metrics.connection_count) * 100 : 0;
  document.querySelector('#connectionProgress').style.width = `${acceptedShare}%`;
  document.querySelector('#connectionProgress').title = `${acceptedShare.toFixed(0)}% of active connections are accepted`;
  document.querySelector('#pendingRequestCount').textContent = metrics.pending_requests;
  document.querySelector('#acceptedRequestCount').textContent = metrics.accepted_requests;
  document.querySelector('#completedRequestCount').textContent = metrics.completed_requests;
  document.querySelector('#declinedRequestCount').textContent = metrics.declined_requests;
  document.querySelector('#navMatchCount').textContent = metrics.match_count;
  document.querySelector('#navRequestCount').textContent = metrics.pending_requests;
}

function renderSkills() {
  const chips = document.querySelector('#skillChips');
  const featured = skills.find(skill => skill.skill_name.toLowerCase() === 'product strategy') || skills[0];
  if (!selectedSkill) selectedSkill = featured;
  document.querySelector('#addSkillSelect').innerHTML = skills
    .map(skill => `<option value="${skill.skill_id}">${escapeHtml(skill.skill_name)} · ${escapeHtml(skill.category)}</option>`).join('');
  const popular = [...skills].sort((a, b) => Number(b.request_count || 0) - Number(a.request_count || 0) || a.skill_name.localeCompare(b.skill_name));
  const shown = [featured, ...popular.filter(skill => Number(skill.skill_id) !== Number(featured.skill_id))].slice(0, 4);
  chips.innerHTML = shown.map(skill => `<button class="skill-chip${Number(skill.skill_id) === Number(selectedSkill.skill_id) ? ' selected' : ''}" data-skill-id="${skill.skill_id}">${escapeHtml(skill.skill_name)}</button>`).join('');
  chips.querySelectorAll('.skill-chip').forEach(button => button.addEventListener('click', () => selectSkill(Number(button.dataset.skillId))));
}

function renderMatches() {
  const filtered = activeFilter === 'top' ? matches.slice(0, 6) : matches;
  const matchCount = dashboardMetrics ? Number(dashboardMetrics.match_count) : matches.length;
  const visibleCount = activeFilter === 'top' ? Math.min(6, matchCount) : matchCount;
  document.querySelector('#matchCount').textContent = matchCount;
  document.querySelector('#matchTabCount').textContent = visibleCount;
  if (dashboardMetrics) {
    const sharedCount = Number(dashboardMetrics.shared_interest_matches);
    document.querySelector('#matchBreakdown').textContent = matchCount
      ? `${Number(dashboardMetrics.average_match_score).toFixed(0)}% average fit · ${sharedCount} share interests`
      : 'No mentors meet these filters';
  }
  document.querySelector('#matchAvatars').innerHTML = filtered.slice(0, 3).map((person, index) => `<span class="avatar ${['ava-lilac','ava-peach','ava-blue'][index]}" title="${escapeHtml(person.candidate_name)}">${initials(person.candidate_name)}</span>`).join('');
  if (!filtered.length) {
    list.innerHTML = '<div class="empty-state"><b>No mentor matches found</b>Try lowering the proficiency filter or choose another skill.</div>';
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
      await api('/api/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requester_id: demoUserId, mentor_id: Number(button.dataset.mentorId), skill_id: Number(selectedSkill.skill_id) }) });
      button.textContent = 'Request sent ✓';
      showToast('Mentorship request saved to PostgreSQL');
      await loadActivity(showAllActivity);
    } catch (error) {
      button.disabled = false;
      showToast(error.message);
    }
  }));
}

async function loadMatches() {
  if (!selectedSkill) return;
  list.innerHTML = '<div class="empty-state"><b>Finding mentors…</b>PostgreSQL is ranking skill strength and shared interests.</div>';
  const params = new URLSearchParams({ requester_id: demoUserId, skill_id: selectedSkill.skill_id, min_proficiency: minProficiency, shared_interests_only: sharedInterestsOnly ? '1' : '0' });
  try {
    const [rankedMatches, metrics] = await Promise.all([
      api(`/api/matches?${params}`),
      api(`/api/dashboard?${new URLSearchParams({ user_id: demoUserId, skill_id: selectedSkill.skill_id, min_proficiency: minProficiency, shared_interests_only: sharedInterestsOnly ? '1' : '0' })}`)
    ]);
    matches = rankedMatches;
    renderDashboardMetrics(metrics);
    renderMatches();
  } catch (error) {
    list.innerHTML = `<div class="empty-state"><b>Could not load matches</b>${escapeHtml(error.message)}</div>`;
  }
}

async function selectSkill(skillId) {
  selectedSkill = skills.find(skill => Number(skill.skill_id) === Number(skillId));
  if (!selectedSkill) return;
  searchInput.value = selectedSkill.skill_name;
  renderSkills();
  await loadMatches();
}

async function loadActivity(expanded = showAllActivity) {
  showAllActivity = expanded;
  const limit = expanded ? 50 : 4;
  const activity = await api(`/api/activity?user_id=${demoUserId}&limit=${limit}`);
  const root = document.querySelector('#activityList');
  if (!activity.length) {
    root.innerHTML = '<div class="empty-state"><b>Your network is getting started</b>Mentorship activity will show here.</div>';
  } else {
    root.innerHTML = activity.map((item, index) => {
      const verb = item.direction === 'sent' ? 'You sent a request to' : 'You received a request from';
      const state = item.status === 'accepted' ? 'accepted' : item.status === 'pending' ? 'pending' : item.status;
      return `<div class="activity-item"><span class="activity-avatar ${['ava-peach','ava-blue','ava-lilac','ava-green'][index % 4]}">${initials(item.other_user)}</span><div><p><strong>${escapeHtml(item.other_user)}</strong> · ${verb} <span class="activity-state">${escapeHtml(state)}</span></p><small>${escapeHtml(item.skill_name)} · ${new Date(item.requested_at).toLocaleDateString()}</small></div>${item.status === 'accepted' ? '<span class="activity-check">✓</span>' : ''}</div>`;
    }).join('');
  }
  document.querySelector('#allActivity').textContent = expanded ? 'Show recent activity ↑' : 'See all activity →';
}

async function loadNetwork() {
  const rows = await api(`/api/network?user_id=${demoUserId}`);
  const root = document.querySelector('#networkList');
  if (!rows.length) {
    root.innerHTML = '<div class="empty-state"><b>No connections yet</b>Send an intro request to start building your network.</div>';
  } else {
    root.innerHTML = rows.map((person, index) => `<div class="network-person"><span class="avatar ${['ava-peach','ava-lilac','ava-blue','ava-green'][index % 4]}">${initials(person.display_name)}</span><div><strong>${escapeHtml(person.display_name)}</strong><small>${escapeHtml(person.headline)} · ${escapeHtml(person.location)}</small></div><span class="status-pill ${escapeHtml(person.status)}">${escapeHtml(person.status)}</span></div>`).join('');
  }
  networkDialog.showModal();
}

function openProfileDialog() {
  if (!currentProfile) return;
  document.querySelector('#profileDisplayName').value = currentProfile.display_name;
  document.querySelector('#profileHeadlineInput').value = currentProfile.headline;
  document.querySelector('#profileLocationInput').value = currentProfile.location;
  profileDialog.showModal();
}

function openSkillDialog() {
  if (!skills.length) return;
  document.querySelector('#addSkillSelect').value = selectedSkill?.skill_id || skills[0].skill_id;
  skillDialog.showModal();
}

async function start() {
  try {
    const [profile, catalog, demand] = await Promise.all([
      api(`/api/profile?user_id=${demoUserId}`), api('/api/skills'), api('/api/demand')
    ]);
    const demandById = new Map(demand.map(row => [Number(row.skill_id), Number(row.request_count)]));
    skills = catalog.map(skill => ({ ...skill, request_count: demandById.get(Number(skill.skill_id)) || 0 }));
    renderProfile(profile);
    renderSkills();
    await Promise.all([loadMatches(), loadActivity()]);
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
  const result = search
    ? skills.find(skill => skill.skill_name.toLowerCase() === search) || skills.find(skill => skill.skill_name.toLowerCase().includes(search))
    : selectedSkill;
  if (result) selectSkill(result.skill_id);
  else showToast('No skill in the catalog matches that search');
});
document.querySelector('#viewAll').addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(item => item.classList.remove('active'));
  document.querySelector('[data-filter="all"]').classList.add('active');
  activeFilter = 'all';
  renderMatches();
});
document.querySelector('#filters').addEventListener('click', () => {
  document.querySelector('#minimumProficiency').value = String(minProficiency);
  document.querySelector('#sharedInterestFilter').checked = sharedInterestsOnly;
  filterDialog.showModal();
});
document.querySelector('#filterForm').addEventListener('submit', async event => {
  event.preventDefault();
  minProficiency = Number(document.querySelector('#minimumProficiency').value);
  sharedInterestsOnly = document.querySelector('#sharedInterestFilter').checked;
  filterDialog.close();
  await loadMatches();
  showToast(`Filters applied · proficiency ${minProficiency}+${sharedInterestsOnly ? ' · shared interest' : ''}`);
});

document.querySelector('#profileForm').addEventListener('submit', async event => {
  event.preventDefault();
  const payload = {
    user_id: demoUserId,
    display_name: document.querySelector('#profileDisplayName').value.trim(),
    headline: document.querySelector('#profileHeadlineInput').value.trim(),
    location: document.querySelector('#profileLocationInput').value.trim()
  };
  try {
    const updated = await api('/api/profile', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    renderProfile({ ...currentProfile, ...updated });
    profileDialog.close();
    showToast('Profile saved to PostgreSQL');
  } catch (error) { showToast(error.message); }
});

document.querySelector('#skillForm').addEventListener('submit', async event => {
  event.preventDefault();
  const payload = {
    user_id: demoUserId,
    skill_id: Number(document.querySelector('#addSkillSelect').value),
    proficiency: Number(document.querySelector('#addSkillProficiency').value),
    years_experience: Number(document.querySelector('#addSkillYears').value),
    is_mentor: document.querySelector('#addSkillMentor').checked
  };
  try {
    const saved = await api('/api/user-skills', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    currentProfile = await api(`/api/profile?user_id=${demoUserId}`);
    renderProfile(currentProfile);
    selectedSkill = skills.find(skill => Number(skill.skill_id) === Number(saved.skill_id)) || selectedSkill;
    skillDialog.close();
    renderSkills();
    await loadMatches();
    showToast('Skill saved to your profile');
  } catch (error) { showToast(error.message); }
});

document.querySelector('#networkNav').addEventListener('click', async event => {
  event.preventDefault();
  try { await loadNetwork(); } catch (error) { showToast(error.message); }
});
document.querySelector('#profileMenu').addEventListener('click', openProfileDialog);
document.querySelector('#editProfile').addEventListener('click', openProfileDialog);
document.querySelector('#notificationsButton').addEventListener('click', async () => {
  try {
    await loadActivity(true);
    document.querySelector('#requests').scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast('Showing your latest mentorship activity');
  } catch (error) { showToast(error.message); }
});
document.querySelector('#allActivity').addEventListener('click', async () => {
  try { await loadActivity(!showAllActivity); }
  catch (error) { showToast(error.message); }
});
document.querySelector('#activityMenu').addEventListener('click', async () => {
  try { await loadActivity(true); showToast('Showing all recent requests'); }
  catch (error) { showToast(error.message); }
});
document.querySelector('#addSkills').addEventListener('click', event => { event.preventDefault(); openSkillDialog(); });
document.querySelector('#bannerArrow').addEventListener('click', () => document.querySelector('#skillSearch').focus());
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => document.querySelector(`#${button.dataset.close}`).close()));

start();
