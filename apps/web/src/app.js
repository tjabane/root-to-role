'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = value => { try { const url = new URL(value); return ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; } };
function analyse(list) {
 const covered = list.filter(job => !job.requiresReview && Array.isArray(job.required));
 const counts = new Map();
 for (const job of covered) for (const term of new Set(job.required)) counts.set(term,(counts.get(term)||0)+1);
 return {covered:covered.length,skills:[...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))};
}
function filterJobs(list, state) {
 const query = state.query.trim().toLocaleLowerCase();
 return list.filter(job => (state.role==='all'||(state.role==='other'?!job.role:job.role===state.role)) && (state.location==='all'||(job.location||'Location unknown')===state.location) && (!query||[job.title,job.company,...(job.required||[])].join(' ').toLocaleLowerCase().includes(query))).sort((a,b)=>b.seen.localeCompare(a.seen)||a.id.localeCompare(b.id));
}
function start(){
 if(typeof jobs==='undefined'||typeof datasetMetadata==='undefined'||typeof roleGroups==='undefined'){$('failure').hidden=false;$('overview').hidden=true;$('snapshot').textContent='Snapshot unavailable.';return;}
 const params=new URLSearchParams(location.search);
 const state={view:params.get('view')||'roles',role:params.get('role')||'all',location:params.get('location')||'all',query:params.get('q')||'',limit:30};
 const groups=[...roleGroups,{id:'other',name:'Other / unclassified'}];
 if(!['roles','jobs','skills'].includes(state.view))state.view='roles';
 if(!['all',...groups.map(g=>g.id)].includes(state.role))state.role='all';
 const locations=[...new Set(jobs.map(job=>job.location||'Location unknown'))].sort((a,b)=>a.localeCompare(b));
 if(state.location!=='all'&&!locations.includes(state.location))state.location='all';
 for(const group of groups)$('role').add(new Option(group.name,group.id));
 for(const name of locations)$('location').add(new Option(name,name));
 $('query').value=state.query;$('role').value=state.role;$('location').value=state.location;
 $('snapshot').textContent=`${jobs.length} listings · Last collected ${datasetMetadata.snapshotDate||'date unknown'} · Current availability unverified. No listings are confirmed open by this snapshot.`;
 const roleSkills=new Map(roleGroups.map(group=>[group.id,new Set()]));
 for(const job of jobs)if(roleSkills.has(job.role)&&!job.requiresReview&&Array.isArray(job.required))for(const skill of job.required)roleSkills.get(job.role).add(SkillScores.key(skill));
 let selectedProjectSkill=null;
 function renderScoreboards(){
 $('roles').innerHTML=roleGroups.map(group=>{
  const list=jobs.filter(job=>group.id==='other'?!job.role:job.role===group.id);
  const score=SkillScores.roleScore(list,false);
  const related=selectedProjectSkill&&roleSkills.get(group.id).has(selectedProjectSkill);
  return `<a class="role${selectedProjectSkill?(related?' role-highlight':' role-dim'):''}" href="?view=jobs&role=${encodeURIComponent(group.id)}"><div class="bar-label"><strong>${esc(group.name)}</strong><span>${score.covered} / ${list.length} jobs matched</span></div><div class="job-bar" role="meter" aria-label="${esc(group.name)} jobs matched" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${score.covered}"><span style="width:${list.length?score.covered/list.length*100:0}%"></span></div></a>`;
 }).join('');
 $('project-cards').innerHTML=SkillScores.projects.map(project=>{
  const projectSkills=new Set(project.skills.map(SkillScores.key));
  const relevant=roleGroups.map(group=>({group,count:jobs.filter(job=>job.role===group.id&&!job.requiresReview&&Array.isArray(job.required)&&job.required.some(skill=>projectSkills.has(SkillScores.key(skill)))).length})).filter(item=>item.count>0);
  return `<article class="project-card"><h3>${esc(project.name)}</h3><div class="project-skill-list">${project.skills.map(skill=>{const key=SkillScores.key(skill);return `<button type="button" class="project-skill${selectedProjectSkill===key?' active':''}" data-project-skill="${esc(key)}" aria-pressed="${selectedProjectSkill===key}">${esc(skill)}</button>`;}).join('')}</div><div class="project-roles" aria-label="Related roles">${relevant.map(({group,count})=>`<a class="role-tag" href="?view=jobs&role=${encodeURIComponent(group.id)}">${esc(group.name)} <span class="role-tag-count">${count} ${count===1?'job':'jobs'}</span></a>`).join('')||'<span>No linked roles in this snapshot</span>'}</div><button type="button" class="complete-project" data-complete-project="${project.id}" aria-pressed="${SkillScores.isComplete(project.id)}">${SkillScores.isComplete(project.id)?'Completed':'Mark complete'}</button></article>`;
 }).join('');
 const selectedName=SkillScores.projects.flatMap(project=>project.skills).find(skill=>SkillScores.key(skill)===selectedProjectSkill);
 const count=roleGroups.filter(group=>roleSkills.get(group.id).has(selectedProjectSkill)).length;
 $('skill-selection').textContent=selectedName?`${selectedName} appears in ${count} ${count===1?'role':'roles'}. Select it again to clear.`:'';
 }
 $('project-cards').addEventListener('click',event=>{const complete=event.target.closest('[data-complete-project]');if(complete){const id=complete.dataset.completeProject;SkillScores.toggleComplete(id);renderScoreboards();$('project-cards').querySelector(`[data-complete-project="${id}"]`)?.focus();return;}const button=event.target.closest('[data-project-skill]');if(!button)return;const key=button.dataset.projectSkill;selectedProjectSkill=selectedProjectSkill===key?null:key;renderScoreboards();[...$('project-cards').querySelectorAll('button')].find(item=>item.dataset.projectSkill===key)?.focus();});
 function saveState(){const p=new URLSearchParams({view:state.view});if(state.role!=='all')p.set('role',state.role);if(state.location!=='all')p.set('location',state.location);if(state.query)p.set('q',state.query);history.replaceState(null,'',`?${p}`);}
 function jobCard(job){const url=safeUrl(job.sourceUrl);return `<article class="job"><h2>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(job.title)}</a>`:esc(job.title)}</h2><p class="company">${esc(job.company)} · ${esc(job.location||'Location unknown')}</p><p>${esc(job.experience||'Experience requirements unknown')}</p><p>Availability unverified · Last seen ${esc(job.seen.slice(0,10)||'unknown')}${job.requiresReview?' · Extraction needs review':''}</p>${Array.isArray(job.required)&&job.required.length?`<details><summary>View extracted required skills (${job.required.length})</summary><div class="tags">${job.required.map(term=>`<span class="tag">${esc(term)}</span>`).join('')}</div></details>`:'<p>Required skills unavailable.</p>'}${url?`<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">View original listing</a></p>`:'<p>Original listing link unavailable.</p>'}</article>`;}
 function render(){
  renderScoreboards();
  document.body.dataset.view=state.view;
  saveState();const list=filterJobs(jobs,state),isSkills=state.view==='skills';
  $('overview').hidden=state.view!=='roles';$('workspace').hidden=state.view==='roles';
  $('title').textContent=isSkills?'What skills come up most?':state.view==='jobs'?'Explore the collection.':'';
  $('intro').textContent=isSkills?'See required skills from reviewed extractions. Select a skill to find its listings.':state.view==='jobs'?'Search what interests you. Open the original listing when a role looks promising.':'Sample GitHub profile';
  $('result-count').textContent=`${list.length} matching listings${!isSkills?` · Showing ${Math.min(state.limit,list.length)}`:''}. Current availability unverified.`;
  $('jobs').hidden=isSkills;$('analytics').hidden=!isSkills;$('empty').hidden=list.length>0;
  if(isSkills){const summary=analyse(list);$('coverage').textContent=`Reviewed requirements available for ${summary.covered} of ${list.length} matching listings. ${list.filter(j=>j.requiresReview).length} extractions flagged for review are excluded. Each listing counts once per skill.`;
   $('skills').innerHTML=summary.skills.slice(0,state.limit).map(skill=>`<tr><th scope="row"><button class="skill" data-skill="${esc(skill.name)}">${esc(skill.name)}</button></th><td>${skill.count} of ${summary.covered} (${Math.round(skill.count/summary.covered*100)}%)</td></tr>`).join('');
   if(!summary.skills.length)$('skills').innerHTML='<tr><td colspan="2">Reliable required skills unavailable for these filters.</td></tr>';
   $('more').hidden=summary.skills.length<=state.limit;
  }else{$('jobs').innerHTML=list.slice(0,state.limit).map(jobCard).join('');$('more').hidden=list.length<=state.limit;}
  for(const link of document.querySelectorAll('nav a')){const p=new URL(link.href).searchParams;if(p.get('view')===state.view)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
 }
 $('filters').addEventListener('submit',e=>e.preventDefault());
 function update(){state.query=$('query').value;state.role=$('role').value;state.location=$('location').value;state.limit=30;render();}
 $('query').addEventListener('input',update);$('role').addEventListener('change',update);$('location').addEventListener('change',update);
 $('reset').addEventListener('click',()=>{$('query').value='';$('role').value='all';$('location').value='all';update();});
 $('more').addEventListener('click',()=>{state.limit+=30;render();});
 $('skills').addEventListener('click',e=>{const button=e.target.closest('[data-skill]');if(!button)return;state.view='jobs';state.query=button.dataset.skill;$('query').value=state.query;state.limit=30;render();$('title').tabIndex=-1;$('title').focus();});
 // Keep scope when switching between jobs and analytics.
 document.querySelectorAll('nav a').forEach(link=>link.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();state.view=new URL(link.href).searchParams.get('view');state.limit=30;render();window.scrollTo(0,0);}));
 render();
}
$('retry').addEventListener('click',()=>location.reload());
start();
