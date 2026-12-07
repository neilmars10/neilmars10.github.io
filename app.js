'use strict';
(() => {
  const KEY = 'neil-portfolio-v1';
  const LINKEDIN = 'https://www.linkedin.com/in/neilmarquez';
  const INITIAL = {
    version: 1,
    profile: {name: 'Neil Marquez', intro: 'MIT AeroAstro, Class of 2029. Projects, experiences, and what I’m learning.'},
    noticeDismissed: false,
    experiences: [
      {id: 'mit-education', title: 'MIT AeroAstro · Class of 2029', organization: 'Massachusetts Institute of Technology', date: '', description: 'Studying aeronautics and astronautics at MIT. Class of 2029.', skills: ['Aerospace / AeroAstro'], link: LINKEDIN},
      {id: 'balloon-project', title: 'High-Altitude Balloon', organization: 'MIT · 16.00', date: '2025-12', description: 'High-altitude balloon project, August–December 2025. More project details coming soon.', skills: ['Aerospace / Flight projects / High-altitude balloons'], link: LINKEDIN},
      {id: 'matlab-certification', title: 'MATLAB Certified', organization: 'MATLAB Coding', date: '2024-05', description: 'MATLAB certification issued in May 2024.', skills: ['Computing / Programming / MATLAB'], link: LINKEDIN},
      {id: 'languages', title: 'Languages', organization: '', date: '', description: 'English: native or bilingual proficiency. Chinese: professional working proficiency. Spanish: limited working proficiency.', skills: ['Communication / Languages / English', 'Communication / Languages / Chinese', 'Communication / Languages / Spanish'], link: LINKEDIN}
    ]
  };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateLabel = value => value ? new Date(value + '-01T12:00:00').toLocaleDateString('en-US', {month:'short', year:'numeric'}) : 'Undated';
  const colorPalette = ['#8870c7', '#3e8d9c', '#bc8c3d', '#608b63', '#bb7188', '#6578bb'];
  const normalize = s => s.normalize('NFKC').toLocaleLowerCase('en-US');
  const pathKey = path => path.map(normalize).join('/');
  const safeLink = value => {try {const u = new URL(value); return ['http:','https:'].includes(u.protocol) ? u.href : '';} catch {return '';}};
  const cloneInitial = () => JSON.parse(JSON.stringify(INITIAL));
  let data = cloneInitial(), storageFailed = false;
  function validate(value) {
    if (!value || value.version !== 1 || typeof value.profile?.name !== 'string' || !value.profile.name.trim() || value.profile.name.length > 60 || typeof value.profile.intro !== 'string' || value.profile.intro.length > 500 || !Array.isArray(value.experiences) || value.experiences.length > 300) throw new Error('This file is not a supported portfolio backup.');
    const ids = new Set();
    const experiences = value.experiences.map(e => {
      if (!e || typeof e.id !== 'string' || !e.id || ids.has(e.id) || typeof e.title !== 'string' || !e.title.trim() || e.title.length > 120 || typeof e.organization !== 'string' || e.organization.length > 120 || typeof e.description !== 'string' || e.description.length > 2000 || typeof e.date !== 'string' || (e.date && !/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(e.date)) || !Array.isArray(e.skills) || !e.skills.length || e.skills.length > 24 || typeof e.link !== 'string') throw new Error('An experience in this backup is invalid.');
      ids.add(e.id);
      const skills = parseSkills(e.skills.join('\n'));
      return {id:e.id, title:e.title.trim(), organization:e.organization.trim(), description:e.description.trim(), date:e.date, skills, link:safeLink(e.link)};
    });
    const clean = {version:1, profile:{name:value.profile.name.trim(), intro:value.profile.intro.trim()}, experiences, noticeDismissed:!!value.noticeDismissed};
    if (buildTree(experiences).nodes.length > 500) throw new Error('Please keep the tree to 500 skills or fewer.');
    return clean;
  }
  function parseSkills(text) {
    const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
    if (!lines.length || lines.length > 24) throw new Error('Add between 1 and 24 skill paths.');
    const seen = new Set();
    return lines.map(line => {
      const parts = line.split('/').map(s => s.trim());
      if (parts.length > 4 || parts.some(s => !s || s.length > 45)) throw new Error('Use up to four levels per skill path, with 1–45 characters per level.');
      return parts;
    }).filter(parts => {const key = pathKey(parts); if(seen.has(key)) return false; seen.add(key); return true;}).map(parts => parts.join(' / '));
  }
  try {const saved = localStorage.getItem(KEY); if (saved) data = validate(JSON.parse(saved));} catch {storageFailed = true;}
  let selected = '', treeData, timelineCount = data.experiences.filter(e=>e.date).length, listMode = false;
  let zoom = 1, pan = {x:0,y:0}, toastTimer;
  function toast(message) {$('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(()=>$('#toast').hidden=true, 6500);}
  function persist() {
    try {localStorage.setItem(KEY, JSON.stringify(data)); storageFailed = false; return true;}
    catch {storageFailed = true; toast('Browser storage is unavailable. Export your content before closing the page.'); return false;}
  }
  function datedExperiences() {return data.experiences.filter(e=>e.date).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));}
  function activeExperiences() {return [...data.experiences.filter(e=>!e.date), ...datedExperiences().slice(0,timelineCount)];}
  function buildTree(experiences) {
    const roots = [], nodes = [], map = new Map();
    for (const experience of experiences) for (const line of experience.skills) {
      const path = line.split('/').map(s=>s.trim()); let parent = null;
      path.forEach((name,index)=>{
        const key = pathKey(path.slice(0,index+1));
        let node = map.get(key);
        if (!node) {node = {key,name,depth:index+1,parent,children:[],evidence:new Set(),path:path.slice(0,index+1)}; map.set(key,node);nodes.push(node);(parent ? parent.children : roots).push(node);}
        node.evidence.add(experience.id); parent = node;
      });
    }
    function weight(n) {n.weight = n.children.length ? n.children.reduce((sum,c)=>sum+weight(c),0) : 1; return n.weight;}
    roots.forEach(weight);
    let cursor = -Math.PI/2, total = roots.reduce((sum,n)=>sum+n.weight,0);
    const gap = roots.length > 1 ? .18 : 0, available = Math.PI*2-gap*roots.length;
    function position(n,start,end,color) {
      n.angle=(start+end)/2;n.color=color;n.r=[0,112,224,327,375][n.depth];n.x=Math.cos(n.angle)*n.r;n.y=Math.sin(n.angle)*n.r;
      let at=start;
      n.children.forEach(child=>{const size=(end-start)*child.weight/n.weight;position(child,at,at+size,color);at+=size;});
    }
    roots.forEach((root,index)=>{const span=available*root.weight/total;position(root,cursor,cursor+span,colorPalette[index%colorPalette.length]);cursor+=span+gap;});
    return {roots,nodes,map};
  }
  function renderProfile() {
    $$('[data-name]').forEach(el=>el.textContent=data.profile.name);
    $('#intro').textContent=data.profile.intro;
    document.title=data.profile.name;
    $('#sample-notice').hidden=data.noticeDismissed;
  }
  function render() {
    renderProfile();
    const dated=datedExperiences();timelineCount=Math.min(timelineCount,dated.length);
    $('#timeline').max=dated.length;$('#timeline').value=timelineCount;$('#timeline').disabled=!dated.length;
    $('#timeline-value').textContent=timelineCount===dated.length?'All experiences':timelineCount?('Through '+dateLabel(dated[timelineCount-1].date)):'Undated experiences only';
    $('#timeline-first').textContent=dated.length?dateLabel(dated[0].date):'Beginning';
    treeData=buildTree(activeExperiences());
    if(selected&&!treeData.map.has(selected))selected='';
    $('#graph-count').textContent=treeData.nodes.length+' skills · '+activeExperiences().length+' experiences';
    $('#graph-empty').hidden=treeData.nodes.length>0;
    $('#legend').innerHTML=treeData.roots.map(n=>`<span><i style="background:${n.color}"></i>${esc(n.name)}</span>`).join('');
    renderGraph();renderSkillList();renderDetail();renderExperiences();
  }
  function renderGraph() {
    const svg=$('#tree');
    const orbits=[112,224,327,375].map(r=>`<circle class="orbit" r="${r}"/>`).join('');
    const selectedNode=treeData.map.get(selected);
    const links=treeData.nodes.map(n=>{
      const p=n.parent||{x:0,y:0,r:0,angle:n.angle};
      const mid=(p.r+n.r)/2;
      const active=selectedNode&&(selected===n.key||selected.startsWith(n.key+'/'));
      return `<path data-path="${esc(n.key)}" class="tree-link${active?' highlight':''}" stroke="${n.color}" d="M${p.x},${p.y} C${Math.cos(p.angle)*mid},${Math.sin(p.angle)*mid} ${Math.cos(n.angle)*mid},${Math.sin(n.angle)*mid} ${n.x},${n.y}"/>`;
    }).join('');
    const nodes=treeData.nodes.map(n=>{
      const left=Math.cos(n.angle)<-.1, radius=5+Math.min(5,Math.sqrt(n.evidence.size)*2);
      const label=n.name.length>23?n.name.slice(0,21)+'…':n.name;
      // Outer labels follow their radius; flip the left side to keep them readable.
      const degrees=n.angle*180/Math.PI, rotation=n.depth>=3?(left?degrees+180:degrees):0;
      return `<g class="node${n.depth===1?' root-domain':''}${n.key===selected?' is-selected':''}" data-key="${esc(n.key)}" transform="translate(${n.x},${n.y})" role="button" tabindex="0" aria-label="${esc(n.path.join(', '))}; ${n.evidence.size} supporting experiences" aria-pressed="${n.key===selected}"><title>${esc(n.path.join(' / '))}</title><circle r="${radius}" fill="${n.color}"/><text x="${left?-13:13}" y="${n.depth===1?-15:5}" text-anchor="${left?'end':'start'}" transform="rotate(${rotation})">${esc(label)}</text></g>`;
    }).join('');
    const shortName=data.profile.name.split(' ')[0].slice(0,12);
    svg.innerHTML=`<g id="tree-transform">${orbits}${links}<circle r="49" fill="#171717"/><text class="center-name" text-anchor="middle" y="4">${esc(shortName)}</text>${nodes}</g>`;
    transformGraph();
  }
  function transformGraph() {const group=$('#tree-transform');if(group)group.setAttribute('transform',`translate(${pan.x} ${pan.y}) scale(${zoom})`);}
  function renderSkillList() {
    function children(nodes) {return `<ul>${nodes.map(n=>`<li><button data-skill="${esc(n.key)}">${esc(n.name)}<span>${n.evidence.size}</span></button>${n.children.length?children(n.children):''}</li>`).join('')}</ul>`;}
    $('#skill-list').innerHTML=treeData.roots.length?treeData.roots.map(n=>`<section class="skill-group"><h3 style="color:${n.color}">${esc(n.name)}</h3>${children([n])}</section>`).join(''):'<p class="muted">Add an experience to begin your skill list.</p>';
  }
  function renderDetail() {
    const node=treeData.map.get(selected), visible=activeExperiences();
    if(!node) {
      $('#skill-detail').innerHTML=`<h3>Select a skill.</h3><p>See which projects and experiences connect to it.</p><p class="detail-tip">Larger nodes have more supporting experiences. They don’t represent proficiency scores.</p>`;
      return;
    }
    const evidence=visible.filter(e=>node.evidence.has(e.id)).sort((a,b)=>b.date.localeCompare(a.date));
    $('#skill-detail').innerHTML=`<p class="detail-tip">${esc(node.path.slice(0,-1).join(' / ')||'Skill family')}</p><h3>${esc(node.name)}</h3><p>${evidence.length} supporting ${evidence.length===1?'experience':'experiences'}</p>${evidence.map(e=>`<div class="detail-evidence"><span>${esc(dateLabel(e.date))}</span><h4><button data-edit="${esc(e.id)}">${esc(e.title)}</button></h4><p>${esc(e.organization)}</p></div>`).join('')}<p class="detail-tip">To develop this skill, add an experience with this path:<br>${esc(node.path.join(' / '))}</p>`;
  }

  function renderExperiences() {
    const all=[...data.experiences].sort((a,b)=>(b.date||'0000').localeCompare(a.date||'0000'));
    $('#experience-count').textContent=all.length+' '+(all.length===1?'experience':'experiences');
    $('#experience-list').innerHTML=all.length?all.map(e=>`<article class="experience-row"><div class="experience-date">${esc(dateLabel(e.date))}</div><div class="experience-main"><h3>${esc(e.title)}</h3>${e.organization?`<p class="organization">${esc(e.organization)}</p>`:''}<p class="description">${esc(e.description)}</p><div class="tags">${e.skills.map(s=>`<button class="tag" data-skill="${esc(pathKey(s.split('/').map(x=>x.trim())))}" title="${esc(s)}">${esc(s.split('/').at(-1).trim())}</button>`).join('')}</div></div><div class="experience-actions">${safeLink(e.link)?`<a href="${esc(safeLink(e.link))}" target="_blank" rel="noopener noreferrer">View source</a>`:''}<button data-edit="${esc(e.id)}" aria-label="Edit ${esc(e.title)}">Edit</button></div></article>`).join(''):'<p class="empty-experiences">Your next chapter starts here. Add an experience to plant your first skills.</p>';
  }
  function chooseSkill(key) {
    if(!treeData.map.has(key)){timelineCount=datedExperiences().length;render();}
    selected=key;renderGraph();renderDetail();
  }
  function openExperience(id) {
    const e=data.experiences.find(e=>e.id===id);
    $('#experience-form').reset();$('#experience-id').value=e?.id||'';
    $('#form-title').textContent=e?'Edit experience':'Add an experience';
    $('#exp-title').value=e?.title||'';$('#exp-org').value=e?.organization||'';$('#exp-date').value=e?.date||'';$('#exp-description').value=e?.description||'';$('#exp-skills').value=e?.skills.join('\n')||(selected?treeData.map.get(selected)?.path.join(' / '):'')||'';$('#exp-link').value=e?.link||'';
    $('#delete-experience').hidden=!e;$('#experience-dialog').showModal();
  }
  async function confirmAction(title,message) {
    $('#confirm-title').textContent=title;$('#confirm-text').textContent=message;
    const dialog=$('#confirm-dialog');dialog.returnValue='';dialog.showModal();
    return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirm'),{once:true}));
  }
  $('#add-experience').addEventListener('click',()=>openExperience());
  $('#empty-add').addEventListener('click',()=>openExperience());
  document.addEventListener('click',event=>{
    const edit=event.target.closest('[data-edit]'),skill=event.target.closest('[data-skill]'),node=event.target.closest('.node');
    if(edit)openExperience(edit.dataset.edit);
    if(skill){chooseSkill(skill.dataset.skill);$('#skills').scrollIntoView({behavior:'smooth',block:'start'});}
    if(node)chooseSkill(node.dataset.key);
  });
  function highlightPath(key) {
    $$('.tree-link').forEach(link=>link.classList.toggle('highlight', !!key&&(key===link.dataset.path||key.startsWith(link.dataset.path+'/'))));
  }
  $('#tree').addEventListener('pointerover',event=>{const node=event.target.closest('.node');if(node)highlightPath(node.dataset.key);});
  $('#tree').addEventListener('pointerout',event=>{if(event.target.closest('.node'))highlightPath(selected);});
  $('#tree').addEventListener('keydown',event=>{const node=event.target.closest('.node');if(node&&['Enter',' '].includes(event.key)){event.preventDefault();const key=node.dataset.key;chooseSkill(key);const replacement=[...$$('.node')].find(n=>n.dataset.key===key);replacement?.focus();}});
  $$('.close-dialog,.cancel-dialog').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
  $('#experience-form').addEventListener('submit',event=>{
    event.preventDefault();
    try {
      const id=$('#experience-id').value||('experience-'+Date.now()+'-'+Math.random().toString(36).slice(2,8));
      const experience={id,title:$('#exp-title').value.trim(),organization:$('#exp-org').value.trim(),date:$('#exp-date').value,description:$('#exp-description').value.trim(),skills:parseSkills($('#exp-skills').value),link:$('#exp-link').value.trim()};
      if(experience.link&&!safeLink(experience.link))throw new Error('Use an http:// or https:// project link.');
      const copy={...data,experiences:[...data.experiences.filter(e=>e.id!==id),experience]};
      data=validate(copy);timelineCount=datedExperiences().length;const saved=persist();render();$('#experience-dialog').close();if(saved)toast('Experience saved. Your skill tree has grown.');
    } catch(error){toast(error.message);}
  });
  $('#delete-experience').addEventListener('click',async()=>{
    const id=$('#experience-id').value;
    if(!await confirmAction('Delete this experience?','This removes the experience and any skills with no other supporting experiences. Export your content first if you want a backup.'))return;
    data.experiences=data.experiences.filter(e=>e.id!==id);timelineCount=datedExperiences().length;const saved=persist();render();$('#experience-dialog').close();if(saved)toast('Experience deleted. The tree has been updated.');
  });
  $('#edit-profile').addEventListener('click',()=>{$('#profile-name').value=data.profile.name;$('#profile-intro').value=data.profile.intro;$('#profile-dialog').showModal();});
  $('#profile-form').addEventListener('submit',event=>{event.preventDefault();const name=$('#profile-name').value.trim(),intro=$('#profile-intro').value.trim();if(!name||!intro){toast('Add a name and introduction.');return;}data.profile={name,intro};const saved=persist();render();$('#profile-dialog').close();if(saved)toast('Profile saved.');});
  $('#dismiss-notice').addEventListener('click',()=>{data.noticeDismissed=true;persist();renderProfile();});
  $('#timeline').addEventListener('input',event=>{timelineCount=Number(event.target.value);render();});
  function setView(list){listMode=list;$('#skill-list').hidden=!list;$('#graph-stage').hidden=list;$('.zoom-controls').hidden=list;$('#graph-view').classList.toggle('active',!list);$('#list-view').classList.toggle('active',list);$('#graph-view').setAttribute('aria-pressed',!list);$('#list-view').setAttribute('aria-pressed',list);}
  $('#graph-view').addEventListener('click',()=>setView(false));$('#list-view').addEventListener('click',()=>setView(true));
  $('#zoom-in').addEventListener('click',()=>{zoom=Math.min(3,zoom*1.2);transformGraph();});$('#zoom-out').addEventListener('click',()=>{zoom=Math.max(.4,zoom/1.2);transformGraph();});$('#zoom-reset').addEventListener('click',()=>{zoom=1;pan={x:0,y:0};transformGraph();});
  let drag=null;
  const stage=$('#graph-stage'),svg=$('#tree');
  function svgPoint(event){const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;return point.matrixTransform(svg.getScreenCTM().inverse());}
  stage.addEventListener('pointerdown',event=>{if(event.target.closest('.node')||event.target.closest('button'))return;const point=svgPoint(event);drag={id:event.pointerId,start:point,pan:{...pan}};stage.setPointerCapture(event.pointerId);});
  stage.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;const p=svgPoint(event);pan={x:drag.pan.x+p.x-drag.start.x,y:drag.pan.y+p.y-drag.start.y};transformGraph();});
  stage.addEventListener('pointerup',()=>drag=null);stage.addEventListener('pointercancel',()=>drag=null);
  $('#export-data').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='neil-marquez-portfolio.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Portfolio backup exported. Keep it with your website files.');});
  $('#import-data').addEventListener('click',()=>$('#import-file').click());
  $('#import-file').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    try {if(file.size>2000000)throw new Error('Please choose a portfolio backup smaller than 2 MB.');const imported=validate(JSON.parse(await file.text()));if(!await confirmAction('Replace your portfolio content?',`Importing this file replaces your current profile and ${data.experiences.length} experiences with ${imported.experiences.length} experiences. Export a backup first if needed.`))return;data=imported;selected='';timelineCount=datedExperiences().length;zoom=1;pan={x:0,y:0};const saved=persist();render();if(saved)toast('Portfolio imported. Your tree is ready.');}
    catch(error){toast(error instanceof SyntaxError?'This file is not valid JSON. Choose an exported portfolio backup.':error.message);}
    finally {event.target.value='';}
  });
  render();
  if(storageFailed)toast('Saved content could not be loaded. Export a backup after editing, and use the same browser to return.');
})();
