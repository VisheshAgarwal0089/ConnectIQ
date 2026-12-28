const people = [
  {name:'Jordan Miller', initials:'JM', avatar:'ava-peach', role:'Director of Product · Northstar', location:'San Francisco, CA', type:'mentor', score:98, skills:['Product strategy','Roadmapping','Leadership'], shared:'Product strategy', note:'Mentored 12 people · 8 years experience'},
  {name:'Sam Chen', initials:'SC', avatar:'ava-lilac', role:'Staff Product Manager · Linear', location:'New York, NY', type:'mentor', score:94, skills:['Product strategy','Data visualization','SQL analytics'], shared:'Open source · Product strategy', note:'Mentored 8 people · 10 years experience'},
  {name:'Alex Kim', initials:'AK', avatar:'ava-blue', role:'Product Lead · Figma', location:'Seattle, WA', type:'peer', score:91, skills:['Product strategy','UX design','User research'], shared:'Design systems · Product strategy', note:'Building thoughtful product teams'},
  {name:'Priya Nair', initials:'PN', avatar:'ava-green', role:'Senior PM · Stripe', location:'Austin, TX', type:'mentor', score:88, skills:['Product strategy','Experimentation','Growth strategy'], shared:'Climate tech · Startups', note:'Mentored 5 people · 7 years experience'}
];
const list = document.querySelector('#peopleList');
const toast = document.querySelector('#toast');
let activeFilter = 'all';
let selectedSkill = 'Product strategy';
function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),2400)}
function render(){
  const term=document.querySelector('#skillSearch').value.trim().toLowerCase();
  const selected=people.filter(person=>(activeFilter==='all'||person.type===activeFilter)&&(!term||person.skills.some(skill=>skill.toLowerCase().includes(term))||person.role.toLowerCase().includes(term)||person.name.toLowerCase().includes(term)));
  list.innerHTML=selected.length?selected.map(person=>`<article class="person-card"><span class="avatar ${person.avatar}">${person.initials}</span><div class="person-main"><div class="person-name"><strong>${person.name}</strong><span class="verified">✓</span></div><div class="person-role">${person.role}</div><div class="person-meta">${person.location}<span>·</span>${person.note}</div><div class="match-label">${person.shared}</div><div class="skill-tags">${person.skills.map(skill=>`<span class="skill-tag ${skill.toLowerCase()===selectedSkill.toLowerCase()?'primary':''}">${skill}</span>`).join('')}</div></div><div class="person-actions"><span class="match-score">${person.score}% match</span><button class="connect-button" data-name="${person.name}">Say hello&nbsp; ↗</button></div></article>`).join(''):'<div class="empty-state"><b>No matches just yet</b>Try another skill or clear the search to see more people.</div>';
  list.querySelectorAll('.connect-button').forEach(button=>button.addEventListener('click',()=>showToast(`Intro request drafted for ${button.dataset.name}`)));
}
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(item=>item.classList.remove('active'));tab.classList.add('active');activeFilter=tab.dataset.filter;render()}));
document.querySelectorAll('.skill-chip').forEach(chip=>chip.addEventListener('click',()=>{document.querySelectorAll('.skill-chip').forEach(item=>item.classList.remove('selected'));chip.classList.add('selected');selectedSkill=chip.dataset.skill;document.querySelector('#skillSearch').value=selectedSkill;render()}));
document.querySelector('#skillSearch').addEventListener('input',render);
document.querySelector('#searchButton').addEventListener('click',()=>{document.querySelector('#peopleList').scrollIntoView({behavior:'smooth',block:'center'});render()});
document.querySelector('#viewAll').addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(item=>item.classList.remove('active'));document.querySelector('[data-filter="all"]').classList.add('active');activeFilter='all';document.querySelector('#skillSearch').value='';render();showToast('Showing all curated matches')});
document.querySelector('#filters').addEventListener('click',()=>showToast('Showing mentors with shared skills and interests'));
document.querySelector('#editProfile').addEventListener('click',()=>showToast('Profile editor preview'));
document.querySelector('#allActivity').addEventListener('click',()=>showToast('You’re all caught up on recent activity'));
document.querySelector('#addSkills').addEventListener('click',event=>{event.preventDefault();showToast('Profile skills are ready to update')});
render();
