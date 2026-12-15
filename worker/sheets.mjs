const ROUTES=new Map([
  ['/api/sheets/experiences','EXPERIENCES_CSV_URL'],
  ['/api/sheets/skills','SKILLS_CSV_URL'],
  ['/api/sheets/coursework','COURSEWORK_CSV_URL']
]);
const TTL=300, MAX_BYTES=2_000_000;
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, OPTIONS'};
const problem=(message,status)=>new Response(message,{status,headers:{...cors,'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});

function publishedUrl(value) {
  try {
    const url=new URL(value);
    if(url.protocol!=='https:' || url.hostname!=='docs.google.com' || url.port || url.username || url.password || !/^\/spreadsheets\/d\/(?:e\/)?[\w-]+\/pub$/.test(url.pathname) || url.searchParams.get('output')!=='csv' || !/^\d+$/.test(url.searchParams.get('gid')||'')) throw new Error();
    return url.href;
  } catch {throw new Error('Configure a published Google Sheets CSV URL with gid and output=csv.');}
}
export async function handleRequest(request,env,ctx,{fetcher=fetch,cache=globalThis.caches?.default}={}) {
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/sheets/')) return env.ASSETS.fetch(request);
  if(!ROUTES.has(url.pathname)) return problem('Not found.',404);
  if(request.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
  if(request.method!=='GET') return problem('Use GET.',405);
  let upstream;
  try {upstream=publishedUrl(env[ROUTES.get(url.pathname)]);} catch(error){return problem(error.message,503);}
  // Changing a configured source invalidates its cache. Client input never chooses the upstream.
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(upstream));
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const key=new Request(`${url.origin}${url.pathname}?source=${hash}`);
  let hit;
  try {hit=await cache?.match(key);} catch {}
  const forBrowser=(response,state)=>{
    const headers=new Headers(response.headers);
    headers.set('Cache-Control','no-store');headers.set('X-Sheet-Cache',state);
    return new Response(response.body,{status:response.status,headers});
  };
  if(hit) return forBrowser(hit,'HIT');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  try {
    const response=await fetcher(upstream,{redirect:'follow',signal:controller.signal,headers:{Accept:'text/csv'}});
    if(!response.ok) throw new Error('Google Sheets is unavailable.');
    if(Number(response.headers.get('content-length'))>MAX_BYTES) throw new Error('CSV exceeds 2 MB.');
    const csv=await response.text();
    if(!csv.trim() || csv.length>MAX_BYTES || /^\s*</.test(csv) || response.headers.get('content-type')?.includes('text/html')) throw new Error('Google did not return CSV.');
    const fresh=new Response(csv,{headers:{...cors,'Content-Type':'text/csv; charset=utf-8','Cache-Control':`public, max-age=${TTL}`,'X-Content-Type-Options':'nosniff'}});
    if(cache) ctx.waitUntil(cache.put(key,fresh.clone()).catch(()=>{}));
    return forBrowser(fresh,'MISS');
  } catch {return problem('The sheet could not be loaded. Please try again shortly.',502);}
  finally {clearTimeout(timer);}
}
export default {fetch:handleRequest};
