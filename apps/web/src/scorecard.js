'use strict';
const SkillScores = (() => {
 const levels=['No evidence','Learning','Building','Applying'];
 const aliases=new Map([['js','javascript'],['nodejs','node.js'],['node js','node.js'],['postgres','postgresql'],['continuous integration/continuous delivery','ci/cd'],['continuous integration and continuous delivery','ci/cd'],['amazon web services','aws'],['application programming interfaces','apis'],['api','apis']]);
 const key=term=>{const normalized=String(term).trim().toLowerCase();return aliases.get(normalized)||normalized;};
 const seed={python:2,javascript:2,sql:1,git:2,'ci/cd':1,docker:0,apis:1,testing:1,etl:0,'machine learning':1,aws:0};
 const projects=[
  {id:'api',name:'Build a job search API',description:'Serve searchable jobs from a SQL database, add automated tests, and package the service in Docker.',deliverable:'A working API, database schema, tests, and a reproducible container.',skills:['Python','SQL','APIs','Testing','Docker']},
  {id:'pipeline',name:'Ship a reliable data pipeline',description:'Clean a job dataset, load it into SQL, and run validation automatically on every change.',deliverable:'An ETL pipeline with checks and a passing CI workflow.',skills:['Python','SQL','ETL','Git','CI/CD']},
  {id:'model',name:'Deploy a role classifier',description:'Train a small baseline classifier and expose its predictions through a containerized API.',deliverable:'An evaluated model, prediction endpoint, and deployment instructions.',skills:['Python','Machine learning','APIs','Docker']}
 ];
 const storageKey='root-to-role-sample-profile-v1';
 const completedKey='root-to-role-completed-projects-v1';
 let profile={...seed},active=null;
 let completed=new Set();
 try{const saved=JSON.parse(localStorage.getItem(storageKey));if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const [name,level] of Object.entries(saved))if(Number.isInteger(level)&&level>=0&&level<=3)profile[key(name)]=level;}catch{}
 try{const saved=JSON.parse(localStorage.getItem(completedKey));if(Array.isArray(saved))completed=new Set(saved.filter(id=>projects.some(project=>project.id===id)));}catch{}
 const current=term=>Math.min(3,(profile[key(term)]||0)+projects.filter(project=>completed.has(project.id)&&project.skills.some(skill=>key(skill)===key(term))).length);
 const projected=(term,projectId=active)=>Math.min(3,current(term)+(projects.find(p=>p.id===projectId)?.skills.some(s=>key(s)===key(term))?1:0));
 const required=job=>[...new Set((job.required||[]).map(key))];
 const assessable=job=>!job.requiresReview&&Array.isArray(job.required)&&required(job).length>0;
 function match(job,preview=true){if(!assessable(job))return null;const terms=required(job);const covered=terms.filter(term=>(preview?projected(term):current(term))>=2).length;return {covered,total:terms.length,complete:covered===terms.length};}
 function roleScore(list,preview=true){const assessed=list.filter(assessable);return {assessed:assessed.length,covered:assessed.filter(job=>match(job,preview).complete).length};}
 function shared(list,groups){const roleIds=new Set(groups.map(group=>group.id)),skills=new Map();for(const job of list){if(!roleIds.has(job.role)||!assessable(job))continue;for(const term of required(job)){if(!skills.has(term))skills.set(term,{key:term,name:job.required.find(name=>key(name)===term),roles:new Set(),count:0});const skill=skills.get(term);skill.roles.add(job.role);skill.count++;}}return [...skills.values()].filter(s=>s.roles.size>=2).sort((a,b)=>b.roles.size-a.roles.size||b.count-a.count||a.name.localeCompare(b.name));}
 function setLevel(term,level){if(!Number.isInteger(level)||level<0||level>3)return;profile[key(term)]=level;try{localStorage.setItem(storageKey,JSON.stringify(profile));}catch{}}
 function reset(){profile={...seed};active=null;try{localStorage.removeItem(storageKey);}catch{}}
 function toggleComplete(id){if(!projects.some(project=>project.id===id))return;if(completed.has(id))completed.delete(id);else completed.add(id);try{localStorage.setItem(completedKey,JSON.stringify([...completed]));}catch{}}
 return {levels,projects,key,current,projected,match,roleScore,shared,setLevel,reset,isComplete:id=>completed.has(id),toggleComplete,get active(){return active;},preview(id){active=active===id?null:(projects.some(p=>p.id===id)?id:null);}};
})();
