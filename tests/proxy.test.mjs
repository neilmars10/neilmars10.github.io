import test from 'node:test';
import assert from 'node:assert/strict';
import {handleRequest} from '../worker/sheets.mjs';
const env={
  EXPERIENCES_CSV_URL:'https://docs.google.com/spreadsheets/d/e/example/pub?gid=0&output=csv',
  SKILLS_CSV_URL:'https://docs.google.com/spreadsheets/d/e/example/pub?gid=123&output=csv',
  ASSETS:{fetch:async()=>new Response('static asset')}
};
const request=(route='/api/sheets/experiences',method='GET')=>new Request('https://neilmarquez.com'+route,{method});
function setup(){
  const entries=new Map(),pending=[];let calls=0;
  const cache={match:async key=>entries.get(key.url)?.clone(),put:async(key,response)=>{entries.set(key.url,response);}};
  const ctx={waitUntil:promise=>pending.push(promise)};
  const fetcher=async url=>{calls++;assert.ok(url.startsWith('https://docs.google.com/'));return new Response('id,title\na,Example',{headers:{'Content-Type':'text/csv'}});};
  return {cache,ctx,fetcher,entries,pending,get calls(){return calls;}};
}
test('proxy caches for 300 seconds, serves a hit, separates tabs and changes cache key with source',async()=>{
  const f=setup();
  let r=await handleRequest(request(),env,f.ctx,f);assert.equal(r.status,200);assert.equal(r.headers.get('X-Sheet-Cache'),'MISS');
  assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Access-Control-Allow-Origin'),'*');
  await Promise.all(f.pending);assert.equal([...f.entries.values()][0].headers.get('Cache-Control'),'public, max-age=300');
  r=await handleRequest(request('/api/sheets/experiences?url=https://evil.test'),env,f.ctx,f);
  assert.equal(r.headers.get('X-Sheet-Cache'),'HIT');assert.equal(f.calls,1);
  r=await handleRequest(request('/api/sheets/skills'),env,f.ctx,f);assert.equal(r.headers.get('X-Sheet-Cache'),'MISS');assert.equal(f.calls,2);
  r=await handleRequest(request(),{...env,EXPERIENCES_CSV_URL:env.EXPERIENCES_CSV_URL.replace('example','new-source')},f.ctx,f);
  assert.equal(r.headers.get('X-Sheet-Cache'),'MISS');assert.equal(f.calls,3);
});
test('proxy rejects missing/bad source config and cannot be an open proxy',async()=>{
  for(const url of ['', 'https://evil.test/pub?gid=0&output=csv','https://docs.google.com/spreadsheets/d/example/edit?gid=0',env.EXPERIENCES_CSV_URL.replace('https:','http:')]){
    let called=false;
    const r=await handleRequest(request(),{...env,EXPERIENCES_CSV_URL:url},{},{fetcher:async()=>{called=true;}});
    assert.equal(r.status,503);assert.equal(called,false);assert.equal(r.headers.get('Cache-Control'),'no-store');
  }
});
test('upstream errors, HTML and oversized responses never enter the edge cache',async()=>{
  for(const response of [new Response('no',{status:500}),new Response('<html>login</html>'),new Response('no',{headers:{'Content-Length':'2000001'}}),new Response('')]){
    const f=setup();const r=await handleRequest(request(),env,f.ctx,{cache:f.cache,fetcher:async()=>response});
    assert.equal(r.status,502);assert.equal(f.entries.size,0);assert.equal(r.headers.get('Cache-Control'),'no-store');
  }
});
test('static assets pass through; API supports OPTIONS and rejects other routes/methods',async()=>{
  const f=setup();
  assert.equal(await (await handleRequest(request('/'),env,f.ctx,f)).text(),'static asset');
  assert.equal((await handleRequest(request('/api/sheets/missing'),env,f.ctx,f)).status,404);
  assert.equal((await handleRequest(request('/api/sheets/skills','POST'),env,f.ctx,f)).status,405);
  assert.equal((await handleRequest(request('/api/sheets/skills','OPTIONS'),env,f.ctx,f)).status,204);
  assert.equal(f.calls,0);
});

test('optional Coursework proxy has its own configured source and cache',async()=>{
  const f=setup(),route=request('/api/sheets/coursework');
  assert.equal((await handleRequest(route,env,f.ctx,f)).status,503);
  const connected={...env,COURSEWORK_CSV_URL:'https://docs.google.com/spreadsheets/d/e/courses/pub?gid=456&output=csv'};
  const fresh=await handleRequest(route,connected,f.ctx,f);assert.equal(fresh.status,200);assert.equal(fresh.headers.get('X-Sheet-Cache'),'MISS');
  await Promise.all(f.pending);
  const hit=await handleRequest(route,connected,f.ctx,f);assert.equal(hit.headers.get('X-Sheet-Cache'),'HIT');assert.equal(f.calls,1);
});
