'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateLabel = value => value ? new Date(value + '-01T12:00:00').toLocaleDateString('en-US', {month:'short', year:'numeric'}) : 'Undated';
  const safeLink = value => {try {const u = new URL(value); return ['http:','https:'].includes(u.protocol) ? u.href : '';} catch {return '';}};
  function renderCourses(courses=[],courseIds=[]) {
    const catalog=new Map((data.coursework||[]).map(course=>[course.id,course]));
    const all=[...courseIds.map(id=>catalog.get(id)).filter(Boolean),...courses];
    if(!all.length)return '';
    return `<div class="relevant-courses"><p>Relevant courses</p><ul>${all.map(course=>`<li>${safeLink(course.url)?`<a href="${esc(safeLink(course.url))}" target="_blank" rel="noopener noreferrer">${esc(course.title)}</a>`:esc(course.title)}${course.date?`<span class="course-term">${esc(course.date)}</span>`:''}${course.description?`<p class="course-description">${esc(course.description)}</p>`:''}</li>`).join('')}</ul></div>`;
  }
  const profile={name:'Neil Marquez'};
  let data={version:2,skills:[],experiences:[]}, loaded=false, loading=false;
  const timelineRange = window.PortfolioTimeline.createRange({start:'2006-12'});
  let selected = '', treeData, timelineIndex = timelineRange.max, timelineWheel, listMode = false;
  let zoom = 1, pan = {x:0,y:0}, toastTimer;
  function toast(message) {$('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(()=>$('#toast').hidden=true, 6500);}
  function activeExperiences() {return window.PortfolioTimeline.visibleExperiences(data.experiences,timelineIndex,timelineRange);}
  function resetTimelineToToday() {timelineIndex=timelineRange.max;timelineWheel.setValue(timelineIndex,{notify:false});}
  function render() {
    treeData=window.PortfolioTree.buildTree(data.skills,activeExperiences());
    if(selected&&!treeData.map.has(selected))selected='';
    $('#graph-count').textContent=loaded ? treeData.nodes.length+' skills · '+activeExperiences().length+' experiences' : '';
    $('#graph-empty').hidden=treeData.nodes.length>0;
    $('#graph-empty p').textContent=!loaded ? 'Experiences will appear here when available.' : timelineIndex===timelineRange.max?'No experiences recorded yet.':'No experiences recorded by '+dateLabel(timelineRange.monthAt(timelineIndex))+'.';
    $('#legend').innerHTML=treeData.roots.map(n=>`<span><i style="background:${n.color}"></i>${esc(n.name)}</span>`).join('');
    renderGraph();renderSkillList();renderDetail();renderExperiences();
  }
  function renderGraph() {
    const svg=$('#tree');
    const orbits=[112,224,327,375].map(r=>`<circle class="orbit" r="${r}"/>`).join('');
    const selectedPath=window.PortfolioTree.ancestors(treeData,selected);
    const links=treeData.nodes.map(n=>{
      const p=n.parent||{x:0,y:0,r:0,angle:n.angle};
      const mid=(p.r+n.r)/2;
      const active=selectedPath.has(n.key);
      return `<path data-path="${esc(n.key)}" class="tree-link${active?' highlight':''}" stroke="${n.color}" d="M${p.x},${p.y} C${Math.cos(p.angle)*mid},${Math.sin(p.angle)*mid} ${Math.cos(n.angle)*mid},${Math.sin(n.angle)*mid} ${n.x},${n.y}"/>`;
    }).join('');
    const nodes=treeData.nodes.map(n=>{
      const left=Math.cos(n.angle)<-.1, radius=5+Math.min(5,Math.sqrt(n.evidence.size)*2);
      const label=n.name.length>23?n.name.slice(0,21)+'…':n.name;
      // Outer labels follow their radius; flip the left side to keep them readable.
      const degrees=n.angle*180/Math.PI, rotation=n.depth>=3?(left?degrees+180:degrees):0;
      return `<g class="node${n.depth===1?' root-domain':''}${n.key===selected?' is-selected':''}" data-key="${esc(n.key)}" transform="translate(${n.x},${n.y})" role="button" tabindex="0" aria-label="${esc(n.path.join(', '))}; ${n.evidence.size} supporting experiences" aria-pressed="${n.key===selected}"><title>${esc(n.path.join(' / '))}</title><circle r="${radius}" fill="${n.color}"/><text x="${left?-13:13}" y="${n.depth===1?-15:5}" text-anchor="${left?'end':'start'}" transform="rotate(${rotation})">${esc(label)}</text></g>`;
    }).join('');
    const shortName=profile.name.split(' ')[0].slice(0,12);
    svg.innerHTML=`<g id="tree-transform">${orbits}${links}<circle r="49" fill="#171717"/><text class="center-name" text-anchor="middle" y="4">${esc(shortName)}</text>${nodes}</g>`;
    transformGraph();
  }
  function transformGraph() {const group=$('#tree-transform');if(group)group.setAttribute('transform',`translate(${pan.x} ${pan.y}) scale(${zoom})`);}
  function renderSkillList() {
    function children(nodes) {return `<ul>${nodes.map(n=>`<li><button data-skill="${esc(n.key)}">${esc(n.name)}<span>${n.evidence.size}</span></button>${n.children.length?children(n.children):''}</li>`).join('')}</ul>`;}
    $('#skill-list').innerHTML=treeData.roots.length?treeData.roots.map(n=>`<section class="skill-group"><h3 style="color:${n.color}">${esc(n.name)}</h3>${children([n])}</section>`).join(''):'<p class="muted">No skills to show yet.</p>';
  }
  function renderDetail() {
    const node=treeData.map.get(selected), visible=activeExperiences();
    if(!node) {
      $('#skill-detail').innerHTML=`<h3>Select a skill.</h3><p>See which projects and experiences connect to it.</p><p class="detail-tip">Larger nodes have more supporting experiences. They don’t represent proficiency scores.</p>`;
      return;
    }
    const evidence=visible.filter(e=>node.evidence.has(e.id)).sort((a,b)=>b.date.localeCompare(a.date));
    $('#skill-detail').innerHTML=`<p class="detail-tip">${esc(node.path.slice(0,-1).join(' / ')||'Skill family')}</p><h3>${esc(node.name)}</h3>${node.description?`<p class="description">${esc(node.description)}</p>`:''}${renderCourses(node.courses,node.courseIds)}<p>${evidence.length} supporting ${evidence.length===1?'experience':'experiences'}</p>${evidence.map(e=>`<div class="detail-evidence"><span>${esc(dateLabel(e.date))}</span><h4><a href="#experience-${esc(encodeURIComponent(e.id))}">${esc(e.title)}</a></h4><p>${esc(e.organization)}</p>${renderCourses(e.courses,e.courseIds)}</div>`).join('')}`;
  }

  function renderExperiences() {
    const all=[...data.experiences].sort((a,b)=>(b.date||'0000').localeCompare(a.date||'0000'));
    $('#experience-count').textContent=all.length+' '+(all.length===1?'experience':'experiences');
    $('#experience-list').innerHTML=all.length?all.map(e=>`<article class="experience-row" id="experience-${esc(e.id)}"><div class="experience-date">${esc(dateLabel(e.date))}</div><div class="experience-main"><h3>${esc(e.title)}</h3>${e.organization?`<p class="organization">${esc(e.organization)}</p>`:''}<p class="description">${esc(e.description)}</p>${renderCourses(e.courses,e.courseIds)}<div class="tags">${e.skillIds.map(id=>{const skill=data.skills.find(s=>s.id===id);return `<button class="tag" data-skill="${esc(id)}">${esc(skill.name)}</button>`;}).join('')}</div></div><div class="experience-actions">${safeLink(e.link)?`<a href="${esc(safeLink(e.link))}" target="_blank" rel="noopener noreferrer">View source</a>`:''}</div></article>`).join(''):'<p class="empty-experiences">No experiences to show yet.</p>';
  }
  function chooseSkill(key) {
    if(!treeData.map.has(key)){resetTimelineToToday();render();}
    if(!treeData.map.has(key)){toast('This skill belongs to an experience dated after today.');return;}
    selected=key;renderGraph();renderDetail();
  }
  document.addEventListener('click',event=>{
    const skill=event.target.closest('[data-skill]'),node=event.target.closest('.node');
    if(skill){chooseSkill(skill.dataset.skill);$('#skills').scrollIntoView({behavior:'smooth',block:'start'});}
    if(node)chooseSkill(node.dataset.key);
  });
  function highlightPath(key) {
    const path=window.PortfolioTree.ancestors(treeData,key);
    $$('.tree-link').forEach(link=>link.classList.toggle('highlight',path.has(link.dataset.path)));
  }
  $('#tree').addEventListener('pointerover',event=>{const node=event.target.closest('.node');if(node)highlightPath(node.dataset.key);});
  $('#tree').addEventListener('pointerout',event=>{if(event.target.closest('.node'))highlightPath(selected);});
  $('#tree').addEventListener('keydown',event=>{const node=event.target.closest('.node');if(node&&['Enter',' '].includes(event.key)){event.preventDefault();const key=node.dataset.key;chooseSkill(key);const replacement=[...$$('.node')].find(n=>n.dataset.key===key);replacement?.focus();}});
  function setView(list){listMode=list;$('#skill-list').hidden=!list;$('#graph-stage').hidden=list;$('.zoom-controls').hidden=list;$('#graph-view').classList.toggle('active',!list);$('#list-view').classList.toggle('active',list);$('#graph-view').setAttribute('aria-pressed',!list);$('#list-view').setAttribute('aria-pressed',list);}
  $('#graph-view').addEventListener('click',()=>setView(false));$('#list-view').addEventListener('click',()=>setView(true));
  $('#zoom-in').addEventListener('click',()=>{zoom=Math.min(3,zoom*1.2);transformGraph();});$('#zoom-out').addEventListener('click',()=>{zoom=Math.max(.4,zoom/1.2);transformGraph();});$('#zoom-reset').addEventListener('click',()=>{zoom=1;pan={x:0,y:0};transformGraph();});
  let drag=null;
  const stage=$('#graph-stage'),svg=$('#tree');
  function svgPoint(event){const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;return point.matrixTransform(svg.getScreenCTM().inverse());}
  stage.addEventListener('pointerdown',event=>{if(event.target.closest('.node')||event.target.closest('button'))return;const point=svgPoint(event);drag={id:event.pointerId,start:point,pan:{...pan}};stage.setPointerCapture(event.pointerId);});
  stage.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;const p=svgPoint(event);pan={x:drag.pan.x+p.x-drag.start.x,y:drag.pan.y+p.y-drag.start.y};transformGraph();});
  stage.addEventListener('pointerup',()=>drag=null);stage.addEventListener('pointercancel',()=>drag=null);
  function status(message,retry=false) {
    $('#data-status-text').textContent=message;$('#data-status').hidden=!message;$('#retry-data').hidden=!retry;
  }
  async function refresh() {
    if(loading)return;
    loading=true;$('#retry-data').disabled=true;
    status(loaded?'Checking for updates…':'Loading experiences…');
    const show=result=>{data=result.data;loaded=true;render();};
    let storage;
    try {storage=window.localStorage;} catch {}
    try {
      const result=await window.PortfolioSheets.load(window.PORTFOLIO_CONFIG||{},{storage,onCached:result=>{show(result);status('Showing saved experiences while checking for updates…');}});
      show(result);
      if(result.source==='cache') {
        const when=new Date(result.savedAt).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
        status('Updates are unavailable. Showing saved experiences from '+when+'.',true);
        console.warn('Using saved sheet data:',result.error);
      } else status(result.cacheSaved?'':'Experiences loaded. This browser cannot save an offline copy.');
    } catch(error) {
      status('Experiences are temporarily unavailable. Please try again later.',true);
      console.error('Could not load portfolio sheets:',error);
    } finally {loading=false;$('#retry-data').disabled=false;}
  }
  $('#retry-data').addEventListener('click',refresh);
  timelineWheel=window.PortfolioTimeline.createWheel({viewport:$('#date-wheel'),input:$('#timeline'),items:$('#date-wheel-items'),output:$('#timeline-value'),jump:$('#timeline-jump'),todayButton:$('#timeline-today'),range:timelineRange,onChange:index=>{timelineIndex=index;render();}});
  render();
  refresh();
})();
