'use strict';
(() => {
  const HEADERS = {
    Experiences: ['id','title','organization','date','description','skill_ids','link','publish'],
    Skills: ['id','name','parent_id','description','color']
  };
  const CACHE_KEY = 'neil-portfolio-sheets-v1';
  const MAX_BYTES = 2_000_000;
  const fail = (sheet, row, message) => {throw new Error(`${sheet}${row ? ' row '+row : ''}: ${message}`);};
  const text = value => typeof value === 'string' ? value.trim() : '';
  function parseCourses(value,row,sheet='Experiences') {
    if (!value) return [];
    if (value.length > 12000) fail(sheet,row,'relevant_courses is too long.');
    return value.split(/\r?\n/).map(text).filter(Boolean).map(line=>{
      const separator=line.indexOf('|');
      if(separator<1) fail(sheet,row,'Use Course name | https://course-url in relevant_courses, one course per line.');
      return {title:line.slice(0,separator).trim(),url:line.slice(separator+1).trim()};
    });
  }
  function parseRows(csv, sheet, Papa) {
    if (typeof csv !== 'string' || csv.length > MAX_BYTES || /^\s*</.test(csv)) fail(sheet,0,'Expected a published CSV, not an HTML page.');
    if (!Papa?.parse) throw new Error('Papa Parse is unavailable.');
    const result = Papa.parse(csv, {delimiter:',',header:false,dynamicTyping:false,skipEmptyLines:false});
    if (result.errors.length) fail(sheet,(result.errors[0].row ?? 0)+1,result.errors[0].message);
    const [first=[],...rows] = result.data;
    const headers = first.map(value=>text(value).replace(/^\uFEFF/,''));
    if (new Set(headers).size !== headers.length || headers.some(h=>!h)) fail(sheet,1,'Column headers must be unique and nonempty.');
    const missing = HEADERS[sheet].filter(h=>!headers.includes(h));
    if (missing.length) fail(sheet,1,'Missing columns: '+missing.join(', '));
    return rows.flatMap((cells,index)=>{
      if (cells.every(value=>!text(value))) return [];
      if (cells.slice(headers.length).some(value=>text(value))) fail(sheet,index+2,'More values than column headers.');
      return [{...Object.fromEntries(headers.map((h,i)=>[h,text(cells[i])])),_row:index+2}];
    });
  }
  function validate(input) {
    if (!input || input.version !== 2 || !Array.isArray(input.skills) || !Array.isArray(input.experiences)) throw new Error('Invalid portfolio data.');
    if (input.skills.length > 1000 || input.experiences.length > 5000) throw new Error('Portfolio is too large.');
    const skillMap = new Map(), experienceIds = new Set();
    const identifier = (value,sheet,row) => {
      if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(value)) fail(sheet,row,'Use a unique lowercase ID with letters, numbers, hyphens or underscores.');
      return value;
    };
    const field = (value,sheet,row,name,max=3000) => {
      if (typeof value !== 'string' || value.length > max) fail(sheet,row,`Invalid ${name}.`);
      return value.trim();
    };
    function validateCourses(values,sheet,row) {
      // Accept saved content from before either optional courses column existed.
      const courseValues=values ?? [];
      if(!Array.isArray(courseValues) || courseValues.length>30) fail(sheet,row,'Use at most 30 relevant courses.');
      return courseValues.map(course=>{
        const title=field(course?.title,sheet,row,'course name',200);
        const url=field(course?.url,sheet,row,'course URL',2000);
        if(!title) fail(sheet,row,'Each relevant course needs a name.');
        try {if(!['http:','https:'].includes(new URL(url).protocol)) throw new Error();}
        catch {fail(sheet,row,'Each relevant course needs a full https:// or http:// URL.');}
        return {title,url};
      });
    }
    const skills = input.skills.map(s=>{
      const row=s._row, id=identifier(s.id,'Skills',row);
      if (skillMap.has(id)) fail('Skills',row,'Duplicate ID: '+id);
      const name=field(s.name,'Skills',row,'name',120);
      if (!name) fail('Skills',row,'A name is required.');
      const parentId=field(s.parentId,'Skills',row,'parent_id',80);
      const description=field(s.description,'Skills',row,'description');
      const color=field(s.color,'Skills',row,'color',7);
      if (color && !/^#[0-9a-f]{6}$/i.test(color)) fail('Skills',row,'Color must be #RRGGBB or blank.');
      const skill={id,name,parentId,description,color,courses:validateCourses(s.courses,'Skills',row)};
      skillMap.set(id,skill);return skill;
    });
    // Check the entire hierarchy, including skills not used by an experience yet.
    for (const [index,skill] of skills.entries()) {
      const ancestors=new Set();let current=skill;
      while (current) {
        if (ancestors.has(current.id)) fail('Skills',input.skills[index]._row,'Circular parent relationship at '+current.id);
        ancestors.add(current.id);
        if (ancestors.size > 4) fail('Skills',input.skills[index]._row,'Use at most four levels in a branch.');
        if (current.parentId && !skillMap.has(current.parentId)) fail('Skills',input.skills[index]._row,'Unknown parent_id: '+current.parentId);
        current=skillMap.get(current.parentId);
      }
    }
    const experiences=input.experiences.map(e=>{
      const row=e._row, id=identifier(e.id,'Experiences',row);
      if (experienceIds.has(id)) fail('Experiences',row,'Duplicate ID: '+id);
      experienceIds.add(id);
      const title=field(e.title,'Experiences',row,'title',120);
      if (!title) fail('Experiences',row,'A title is required.');
      const date=field(e.date,'Experiences',row,'date',40);
      if (date && !/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(date)) fail('Experiences',row,'Date must be YYYY-MM or blank. Set this column to Plain text.');
      if (!Array.isArray(e.skillIds) || !e.skillIds.length) fail('Experiences',row,'At least one skill_ids value is required.');
      const skillIds=[...new Set(e.skillIds)];
      for (const skillId of skillIds) if (!skillMap.has(skillId)) fail('Experiences',row,'Unknown skill ID: '+String(skillId));
      const link=field(e.link,'Experiences',row,'link',2000);
      if (link) {
        try {if (!['http:','https:'].includes(new URL(link).protocol)) throw new Error();}
        catch {fail('Experiences',row,'Link must start with https:// or http://.');}
      }
      const courses=validateCourses(e.courses,'Experiences',row);
      return {id,title,organization:field(e.organization,'Experiences',row,'organization',120),date,description:field(e.description,'Experiences',row,'description'),skillIds,link,courses};
    });
    return {version:2,skills,experiences};
  }
  function parseSheets(experiencesCsv, skillsCsv, Papa=globalThis.Papa) {
    const skills=parseRows(skillsCsv,'Skills',Papa).map(s=>({...s,parentId:s.parent_id,courses:parseCourses(s.relevant_courses,s._row,'Skills')}));
    const experiences=parseRows(experiencesCsv,'Experiences',Papa).filter(e=>{
      const publish=e.publish.toLowerCase();
      if (!['','yes','no','true','false'].includes(publish)) fail('Experiences',e._row,'Publish must be Yes, No, or blank.');
      return !['no','false'].includes(publish);
    }).map(e=>({...e,skillIds:e.skill_ids.split(/[;\n]/).map(text).filter(Boolean),courses:parseCourses(e.relevant_courses,e._row)}));
    return validate({version:2,skills,experiences});
  }
  function sourcesFor(config, baseUrl) {
    const resolve=value=>{
      const url=new URL(value,baseUrl);
      if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use a public HTTPS CSV URL.');
      if (url.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) throw new Error('Use HTTPS for published CSV links.');
      return url.href;
    };
    if (config.proxyBaseUrl) {
      const base=config.proxyBaseUrl.replace(/\/+$/,'');
      return [resolve(base+'/experiences'),resolve(base+'/skills')];
    }
    if (!config.experiencesCsvUrl || !config.skillsCsvUrl) throw new Error('Add both published CSV links in site-config.js, or configure the optional proxy.');
    return [resolve(config.experiencesCsvUrl),resolve(config.skillsCsvUrl)];
  }
  async function load(config,{fetcher=globalThis.fetch,storage,baseUrl=globalThis.location?.href,Papa=globalThis.Papa,onCached=()=>{}}={}) {
    const sources=sourcesFor(config,baseUrl), identity=JSON.stringify(sources);
    let cached;
    try {
      const entry=JSON.parse(storage?.getItem(CACHE_KEY) || 'null');
      if (entry?.version===1 && entry.identity===identity && Number.isFinite(entry.savedAt)) cached={data:validate(entry.data),source:'cache',savedAt:entry.savedAt};
    } catch { /* Storage may be disabled, corrupt or full. Fresh data still works. */ }
    if (cached) onCached(cached);
    const controller=new AbortController();
    const timeoutMs=Math.max(1,Math.min(config.fetchTimeoutMs || 10000,30000));
    let timeout;
    const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(new Error('The sheet request timed out.'));},timeoutMs);});
    try {
      const csvs=await Promise.race([Promise.all(sources.map(async(url,index)=>{
        const response=await fetcher(url,{signal:controller.signal,cache:'no-store',credentials:'omit'});
        if (!response.ok) throw new Error(`${index ? 'Skills' : 'Experiences'} CSV returned HTTP ${response.status}.`);
        if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('CSV exceeds 2 MB.');
        const csv=await response.text();
        if (csv.length > MAX_BYTES) throw new Error('CSV exceeds 2 MB.');
        return csv;
      })),deadline]);
      // Only replace the saved pair after BOTH sheets parse and validate together.
      const data=parseSheets(csvs[0],csvs[1],Papa), savedAt=Date.now();
      let cacheSaved=false;
      try {if(storage){storage.setItem(CACHE_KEY,JSON.stringify({version:1,identity,savedAt,data}));cacheSaved=true;}} catch {}
      return {data,source:'live',savedAt,cacheSaved};
    } catch (error) {
      if (cached) return {...cached,error};
      throw error;
    } finally {clearTimeout(timeout);controller.abort();}
  }
  globalThis.PortfolioSheets={HEADERS,CACHE_KEY,parseSheets,validate,sourcesFor,load};
})();
