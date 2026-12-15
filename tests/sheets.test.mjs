import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import Papa from 'papaparse';
import '../sheet-data.js';
import '../tree-data.js';
import '../timeline.js';
import {buildSite} from '../scripts/build.mjs';
import os from 'node:os';
import path from 'node:path';

const {parseSheets,load,CACHE_KEY}=globalThis.PortfolioSheets;
const experiencesCsv=await fs.readFile(new URL('../templates/Experiences.csv',import.meta.url),'utf8').then(text=>text.replaceAll('\r\n','\n'));
const skillsCsv=await fs.readFile(new URL('../templates/Skills.csv',import.meta.url),'utf8').then(text=>text.replaceAll('\r\n','\n'));
const parse=(e=experiencesCsv,s=skillsCsv)=>parseSheets(e,s,Papa);
const config={experiencesCsvUrl:'https://example.com/experiences.csv',skillsCsvUrl:'https://example.com/skills.csv'};
const rows=csv=>Papa.parse(csv.trimEnd(),{header:true}).data;
const edit=(csv,index,values)=>{const data=rows(csv);for(const row of data)for(const key of Object.keys(values))if(!(key in row))row[key]='';Object.assign(data[index],values);return Papa.unparse(data);};
const memory=()=>{const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};};
const feeds=(e=experiencesCsv,s=skillsCsv)=>async(url,options)=>{
  assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
  return new Response(url.includes('experiences')?e:s);
};
const options=storage=>({storage,Papa,fetcher:feeds()});

test('templates preserve all four experiences and twelve skills with correct hierarchy/evidence',()=>{
  const data=parse();assert.equal(data.experiences.length,4);assert.equal(data.skills.length,12);
  const tree=PortfolioTree.buildTree(data.skills,data.experiences);
  assert.equal(tree.nodes.length,12);assert.equal(tree.map.get('aerospace').evidence.size,2);
  assert.equal(tree.map.get('communication').evidence.size,1);
  assert.deepEqual(tree.map.get('matlab').path,['Computing','Programming','MATLAB']);
  assert.deepEqual([...PortfolioTree.ancestors(tree,'matlab')],['matlab','programming','computing']);
});
test('Papa handles BOM, CRLF, commas, quotes, multiline cells, reordered columns and blank rows',()=>{
  const e=edit(experiencesCsv,0,{title:'Launch, "test"',description:'First line\nSecond, line'});
  const objects=rows(e).map(row=>Object.fromEntries(Object.entries(row).reverse()));
  const parsed=parse('\uFEFF'+Papa.unparse(objects,{newline:'\r\n'})+'\r\n,,,,,,,\r\n');
  assert.equal(parsed.experiences[0].title,'Launch, "test"');
  assert.equal(parsed.experiences[0].description,'First line\nSecond, line');
});
test('No/FALSE skips incomplete drafts and TRUE works with checkbox-style publishing',()=>{
  const e=edit(experiencesCsv,0,{publish:'FALSE',id:'',title:'',skill_ids:''});
  assert.equal(parse(e).experiences.length,3);
  assert.equal(parse(edit(experiencesCsv,0,{publish:'TRUE'})).experiences.length,4);
  assert.throws(()=>parse(edit(experiencesCsv,0,{publish:'maybe'})),/Experiences row 2: Publish/);
});
test('rejects missing/duplicate headers, HTML, malformed quoting and extra cells',()=>{
  assert.throws(()=>parse(experiencesCsv.replace('skill_ids','wrong')),/Missing columns: skill_ids/);
  assert.throws(()=>parse(experiencesCsv.replace('title,','id,')),/unique/);
  assert.throws(()=>parse('<html>Sign in</html>'),/not an HTML/);
  assert.throws(()=>parse(experiencesCsv+'\n"unclosed'),/Quoted field unterminated/);
  assert.throws(()=>parse(experiencesCsv+'\na,b,c,d,e,f,g,h,i,j,k'),/More values/);
});
test('rejects duplicate IDs, broken skill references, invalid month and unsafe link',()=>{
  for(const [values,error] of [
    [{id:'balloon-project'},/Duplicate ID/],[{id:'Bad ID'},/lowercase ID/],
    [{skill_ids:'missing'},/Unknown skill ID: missing/],
    [{date:'2025-13'},/YYYY-MM/],[{date:'12\/01\/2025'},/YYYY-MM/],
    [{link:'javascript:alert(1)'},/Link must/]
  ]) assert.throws(()=>parse(edit(experiencesCsv,0,values)),error);
  assert.throws(()=>parse(experiencesCsv,edit(skillsCsv,1,{id:'aerospace'})),/Duplicate ID/);
});
test('rejects unknown parents, cycles, >4 levels and invalid colors, including unused skills',()=>{
  assert.throws(()=>parse(experiencesCsv,edit(skillsCsv,1,{parent_id:'missing'})),/Unknown parent_id/);
  assert.throws(()=>parse(experiencesCsv,edit(skillsCsv,0,{parent_id:'aeroastro'})),/Circular/);
  assert.throws(()=>parse(experiencesCsv,edit(skillsCsv,1,{color:'red'})),/#RRGGBB/);
  const s=skillsCsv.trimEnd()+'\nextra-one,One,matlab,,\nextra-two,Two,extra-one,,';
  assert.throws(()=>parse(experiencesCsv,s),/four levels/);
});
test('renaming a skill keeps experience references and root colors stable across timeline filters',()=>{
  const data=parse(experiencesCsv,edit(skillsCsv,6,{name:'Renamed MATLAB'}));
  const all=PortfolioTree.buildTree(data.skills,data.experiences);
  assert.equal(all.map.get('matlab').name,'Renamed MATLAB');
  const historical=PortfolioTree.buildTree(data.skills,data.experiences.filter(e=>e.date==='2024-05'));
  assert.equal(all.map.get('computing').color,historical.map.get('computing').color);
  assert.equal(historical.map.get('matlab').evidence.size,1);
});
test('fetches both feeds, stores a validated pair, then shows saved data during refresh',async()=>{
  const storage=memory(),seen=[];
  const live=await load(config,options(storage));assert.equal(live.source,'live');assert.equal(live.cacheSaved,true);
  assert.equal(JSON.parse(storage.getItem(CACHE_KEY)).data.experiences.length,4);
  await load(config,{...options(storage),onCached:value=>seen.push(value.source)});
  assert.deepEqual(seen,['cache']);
});
test('network, one-feed HTTP, HTML and validation failures retain the last-good pair atomically',async()=>{
  const storage=memory();await load(config,options(storage));const before=storage.getItem(CACHE_KEY);
  const cases=[async()=>{throw new Error('offline');},
    async url=>url.includes('skills')?new Response('unavailable',{status:503}):new Response(edit(experiencesCsv,0,{title:'New title'})),
    feeds('<html>Login</html>'),feeds(edit(experiencesCsv,0,{skill_ids:'oops'}))];
  for(const fetcher of cases){
    const result=await load(config,{storage,Papa,fetcher});
    assert.equal(result.source,'cache');assert.ok(result.error);
    assert.equal(result.data.experiences[0].title,'MIT AeroAstro · Class of 2029');
    assert.equal(storage.getItem(CACHE_KEY),before);
  }
});
test('empty valid sheets intentionally clear the tree and replace the cache',async()=>{
  const storage=memory();await load(config,options(storage));
  const result=await load(config,{storage,Papa,fetcher:feeds(experiencesCsv.split('\n')[0],skillsCsv.split('\n')[0])});
  assert.equal(result.source,'live');assert.equal(result.data.experiences.length,0);assert.equal(result.data.skills.length,0);
});
test('no cache, wrong source cache, corrupt cache and invalid cached data cannot masquerade as saved content',async()=>{
  const storage=memory();await load(config,options(storage));
  const offline=async()=>{throw new Error('offline');};
  await assert.rejects(load({...config,skillsCsvUrl:'https://other.com/skills.csv'},{storage,Papa,fetcher:offline}),/offline/);
  for(const value of ['broken',JSON.stringify({version:1,identity:JSON.stringify(Object.values(config)),savedAt:1,data:{version:2,skills:[null],experiences:[]}})]){
    storage.setItem(CACHE_KEY,value);await assert.rejects(load(config,{storage,Papa,fetcher:offline}),/offline/);
  }
  await assert.rejects(load(config,{Papa,fetcher:offline}),/offline/);
});
test('unavailable/quota-limited storage never prevents fresh content loading',async()=>{
  const storage={getItem(){throw new Error('denied');},setItem(){throw new Error('quota');}};
  const result=await load(config,{...options(storage)});assert.equal(result.source,'live');assert.equal(result.cacheSaved,false);
});
test('timeout aborts requests and falls back rather than hanging',async()=>{
  const storage=memory();await load(config,options(storage));let signal;
  const result=await load({...config,fetchTimeoutMs:10},{storage,Papa,fetcher:async(_url,opts)=>{signal=opts.signal;return new Promise(()=>{});}});
  assert.equal(result.source,'cache');assert.match(result.error.message,/timed out/);assert.equal(signal.aborted,true);
});
test('unconfigured sources fail clearly; proxy URLs work without direct links; unsafe schemes are rejected',async()=>{
  await assert.rejects(load({},{Papa}),/both published CSV links/);
  assert.deepEqual(PortfolioSheets.sourcesFor({proxyBaseUrl:'/api/sheets'},'https://neilmarquez.com/'),['https://neilmarquez.com/api/sheets/experiences','https://neilmarquez.com/api/sheets/skills']);
  assert.throws(()=>PortfolioSheets.sourcesFor({...config,skillsCsvUrl:'javascript:alert(1)'}),/HTTPS/);
});
test('static build contains Papa and runtime files but no old data or workbook',async()=>{
  const outputDirectory=await fs.mkdtemp(path.join(os.tmpdir(),'neil-sheets-build-'));
  try{
    await fs.writeFile(path.join(outputDirectory,'content.js'),'old content');
    await buildSite({outputDirectory});
    const files=await fs.readdir(outputDirectory);
    for(const f of ['content.js','portfolio-data.js','portfolio.xlsx','templates','worker'])assert.equal(files.includes(f),false);
    for(const f of ['sheet-data.js','site-config.js','tree-data.js'])assert.ok(files.includes(f));
    assert.ok((await fs.readFile(path.join(outputDirectory,'vendor/papaparse.min.js'),'utf8')).includes('Papa Parse'));
  }finally{await fs.rm(outputDirectory,{recursive:true,force:true});}
});

test('optional relevant_courses supports named links, multiline CSV and blank or absent columns',()=>{
  const value='16.00 — Aerospace, design | https://example.com/course?a=1&b=2\n\nCourse "two" | https://example.com/second';
  const data=parse(edit(experiencesCsv,0,{relevant_courses:value}));
  assert.deepEqual(data.experiences[0].courses,[
    {title:'16.00 — Aerospace, design',url:'https://example.com/course?a=1&b=2'},
    {title:'Course "two"',url:'https://example.com/second'}
  ]);
  assert.deepEqual(data.experiences[1].courses,[]);
  const oldRows=rows(experiencesCsv).map(({relevant_courses,...row})=>row);
  assert.ok(parse(Papa.unparse(oldRows)).experiences.every(e=>e.courses.length===0));
});
test('invalid relevant course syntax and unsafe URLs reject an update with the sheet row',()=>{
  for(const value of ['Course | javascript:alert(1)','Course | /relative',' | https://example.com','Course | ']){
    assert.throws(()=>parse(edit(experiencesCsv,0,{relevant_courses:value})),/Experiences row 2:.*(?:relevant_courses|course)/);
  }
});
test('course links survive saved-data fallback and earlier caches without courses still load',async()=>{
  const storage=memory();
  const data=await load(config,{storage,Papa,fetcher:feeds(edit(experiencesCsv,0,{relevant_courses:'Course | https://example.com/course'}))});
  const offline=async()=>{throw new Error('offline');};
  const fallback=await load(config,{storage,Papa,fetcher:offline});
  assert.equal(fallback.source,'cache');assert.deepEqual(fallback.data.experiences[0].courses,data.data.experiences[0].courses);
  const entry=JSON.parse(storage.getItem(CACHE_KEY));entry.data.experiences.forEach(e=>delete e.courses);storage.setItem(CACHE_KEY,JSON.stringify(entry));
  const old=await load(config,{storage,Papa,fetcher:offline});assert.equal(old.source,'cache');assert.ok(old.data.experiences.every(e=>e.courses.length===0));
});

test('skill course links reach the selected node without being inherited or altering experience links',()=>{
  const data=parse(edit(experiencesCsv,0,{relevant_courses:'Experience course | https://example.com/experience'}),edit(skillsCsv,1,{relevant_courses:'Skill course, one | https://example.com/one?a=1&b=2\nSkill course two | https://example.com/two'}));
  const tree=PortfolioTree.buildTree(data.skills,data.experiences);
  assert.deepEqual(tree.map.get('aeroastro').courses,[{title:'Skill course, one',url:'https://example.com/one?a=1&b=2'},{title:'Skill course two',url:'https://example.com/two'}]);
  assert.deepEqual(tree.map.get('aerospace').courses,[]);
  assert.equal(data.experiences[0].courses[0].title,'Experience course');
  const withoutColumn=rows(skillsCsv).map(({relevant_courses,...row})=>row);
  assert.ok(parse(experiencesCsv,Papa.unparse(withoutColumn)).skills.every(skill=>skill.courses.length===0));
});
test('invalid skill course links identify the Skills row and preserve the last-good pair',async()=>{
  const storage=memory();
  await load(config,{storage,Papa,fetcher:feeds(experiencesCsv,edit(skillsCsv,1,{relevant_courses:'Skill course | https://example.com/course'}))});
  const before=storage.getItem(CACHE_KEY);
  for(const value of ['Name | javascript:alert(1)','Name | /relative',' | https://example.com']){
    const bad=edit(skillsCsv,1,{relevant_courses:value});
    assert.throws(()=>parse(experiencesCsv,bad),/Skills row 3:/);
    const result=await load(config,{storage,Papa,fetcher:feeds(experiencesCsv,bad)});
    assert.equal(result.source,'cache');assert.equal(result.data.skills[1].courses[0].title,'Skill course');
    assert.equal(storage.getItem(CACHE_KEY),before);
  }
});
test('older saved skills without courses remain valid during a feed outage',async()=>{
  const storage=memory();await load(config,options(storage));
  const entry=JSON.parse(storage.getItem(CACHE_KEY));entry.data.skills.forEach(skill=>delete skill.courses);storage.setItem(CACHE_KEY,JSON.stringify(entry));
  const result=await load(config,{storage,Papa,fetcher:async()=>{throw new Error('offline');}});
  assert.equal(result.source,'cache');assert.ok(result.data.skills.every(skill=>skill.courses.length===0));
});

const courseworkCsv=Papa.unparse([
  {id:'16.00-fall-2026',course:'16.00 — Course, one',link:'https://example.com/course?a=1&b=2',description:'Custom "notes"\nSecond line',date:'fall   2026'},
  {id:'6.100A-iap-2026',course:'Course two',link:'',description:'',date:'IAP 2026'},
  {id:'8.01-spring-2026',course:'Course three',link:'https://example.com/three',description:'More notes',date:'Spring 2026'},
  {id:'summer-2026',course:'Summer course',link:'',description:'',date:'Summer 2026'}
]);
const parseCatalog=(e=experiencesCsv,s=skillsCsv,c=courseworkCsv)=>parseSheets(e,s,Papa,c);
const catalogConfig={...config,courseworkCsvUrl:'https://example.com/coursework.csv'};
const catalogFeeds=(e=experiencesCsv,s=skillsCsv,c=courseworkCsv)=>async(url,opts)=>url.includes('coursework')?new Response(c):feeds(e,s)(url,opts);

test('Coursework supports IDs with dots/case, quoted multiline descriptions, optional links and academic terms',()=>{
  const data=parseCatalog();assert.equal(data.coursework.length,4);
  assert.deepEqual(data.coursework[0],{id:'16.00-fall-2026',title:'16.00 — Course, one',url:'https://example.com/course?a=1&b=2',description:'Custom "notes"\nSecond line',date:'Fall 2026'});
  assert.deepEqual(data.coursework.map(c=>c.date),['Fall 2026','IAP 2026','Spring 2026','Summer 2026']);
  assert.equal(data.coursework[1].url,'');
  assert.equal(parseCatalog(experiencesCsv,skillsCsv,edit(courseworkCsv,0,{date:''})).coursework[0].date,'');
});
test('Experiences and Skills reference the same catalog with deduplicated semicolon/comma/newline course IDs',()=>{
  const e=edit(experiencesCsv,0,{course_ids:'16.00-fall-2026, 6.100A-iap-2026;16.00-fall-2026'});
  const s=edit(skillsCsv,1,{course_ids:'6.100A-iap-2026\n16.00-fall-2026'});
  const data=parseCatalog(e,s);
  assert.deepEqual(data.experiences[0].courseIds,['16.00-fall-2026','6.100A-iap-2026']);
  assert.deepEqual(data.skills[1].courseIds,['6.100A-iap-2026','16.00-fall-2026']);
  const tree=PortfolioTree.buildTree(data.skills,data.experiences);
  assert.deepEqual(tree.map.get('aeroastro').courseIds,data.skills[1].courseIds);
  assert.deepEqual(tree.map.get('aerospace').courseIds,[]);
  const updated=parseCatalog(e,s,edit(courseworkCsv,0,{course:'Renamed once',description:'Updated everywhere'}));
  assert.deepEqual(updated.experiences[0].courseIds,data.experiences[0].courseIds);
  assert.equal(updated.coursework.find(c=>c.id===updated.skills[1].courseIds[1]).title,'Renamed once');
});
test('Coursework rejects bad schema/rows and reports unknown references against the referring tab',()=>{
  for(const [values,error] of [[{id:'bad id'},/Coursework row 2:.*course ID/],[{id:'6.100A-iap-2026'},/Duplicate ID/],[{course:''},/course name is required/],[{link:'javascript:alert(1)'},/Link must/],[{date:'Winter 2026'},/Date must be a term/]]){
    assert.throws(()=>parseCatalog(experiencesCsv,skillsCsv,edit(courseworkCsv,0,values)),error);
  }
  assert.throws(()=>parseCatalog(experiencesCsv,skillsCsv,courseworkCsv.replace('course,','wrong,')),/Coursework row 1: Missing columns: course/);
  assert.throws(()=>parseCatalog(edit(experiencesCsv,0,{course_ids:'missing'})),/Experiences row 2: Unknown course ID/);
  assert.throws(()=>parseCatalog(experiencesCsv,edit(skillsCsv,1,{course_ids:'missing'})),/Skills row 3: Unknown course ID/);
  assert.throws(()=>parse(edit(experiencesCsv,0,{course_ids:'16.00-fall-2026'})),/published CSV connection/);
});
test('three feeds refresh/cache atomically and catalog failure cannot mix old courses with new content',async()=>{
  const storage=memory(),e=edit(experiencesCsv,0,{course_ids:'16.00-fall-2026'});
  const live=await load(catalogConfig,{storage,Papa,fetcher:catalogFeeds(e)});
  assert.equal(live.source,'live');assert.equal(live.data.coursework.length,4);
  const before=storage.getItem(CACHE_KEY);
  for(const c of ['<html>Login</html>',edit(courseworkCsv,0,{id:'renamed-id'})]){
    const result=await load(catalogConfig,{storage,Papa,fetcher:catalogFeeds(edit(e,0,{title:'New title'}),skillsCsv,c)});
    assert.equal(result.source,'cache');assert.equal(result.data.experiences[0].title,'MIT AeroAstro · Class of 2029');
    assert.equal(result.data.coursework[0].id,'16.00-fall-2026');assert.equal(storage.getItem(CACHE_KEY),before);
  }
  const failed=await load(catalogConfig,{storage,Papa,fetcher:async(url,opts)=>url.includes('coursework')?new Response('unavailable',{status:503}):feeds()(url,opts)});
  assert.equal(failed.source,'cache');assert.match(failed.error.message,/Coursework CSV returned HTTP 503/);
});
test('Coursework fetching is opt-in for direct and proxy mode, and old caches normalize absent catalog/references',async()=>{
  assert.equal(PortfolioSheets.sourcesFor(config).length,2);
  assert.equal(PortfolioSheets.sourcesFor(catalogConfig).length,3);
  assert.deepEqual(PortfolioSheets.sourcesFor({...catalogConfig,proxyBaseUrl:'/api/sheets'},'https://neilmarquez.com'),['https://neilmarquez.com/api/sheets/experiences','https://neilmarquez.com/api/sheets/skills','https://neilmarquez.com/api/sheets/coursework']);
  const storage=memory();await load(config,options(storage));
  const entry=JSON.parse(storage.getItem(CACHE_KEY));delete entry.data.coursework;
  for(const row of [...entry.data.skills,...entry.data.experiences])delete row.courseIds;
  storage.setItem(CACHE_KEY,JSON.stringify(entry));
  const result=await load(config,{storage,Papa,fetcher:async()=>{throw new Error('offline');}});
  assert.equal(result.source,'cache');assert.deepEqual(result.data.coursework,[]);assert.ok(result.data.skills.every(s=>s.courseIds.length===0));
});

test('manual course names remain visible without URLs while migrating into Coursework',()=>{
  const data=parse(edit(experiencesCsv,0,{relevant_courses:'Unified Engineering'}),edit(skillsCsv,1,{relevant_courses:'Course name without a link'}));
  assert.deepEqual(data.experiences[0].courses,[{title:'Unified Engineering',url:''}]);
  assert.deepEqual(data.skills[1].courses,[{title:'Course name without a link',url:''}]);
});
test('blank spreadsheet spacer columns are ignored but populated unnamed columns require a header',()=>{
  const s=Papa.parse(skillsCsv,{header:false}).data;
  const blank=Papa.unparse(s.map(row=>[...row,'']));assert.equal(parse(experiencesCsv,blank).skills.length,12);
  s[1].push('Name | https://example.com');s[0].push('');
  assert.throws(()=>parse(experiencesCsv,Papa.unparse(s)),/Skills row 1: Column 7 contains data but needs a header/);
});
