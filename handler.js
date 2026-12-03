import { searchPath, routeInfo } from './routes.js';
import { parsePage } from './parser.js';
const ORIGIN = 'https://tooniboy.xyz';
const categories = { anime: '/category/anime/', hindi: '/category/language/hindi-language/', cartoon: '/category/cartoon/', movies: '/category/movies/' };
const cache = new Map(), pending = new Map();
let queue = Promise.resolve(), lastStart = 0;
class RequestError extends Error { constructor(status, message) { super(message); this.status = status; } }
function sourceUrl(path) {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) throw new RequestError(400, 'Supply a same-site path beginning with /.');
  const url = new URL(path, ORIGIN); if (url.origin !== ORIGIN) throw new RequestError(400, 'External URLs are not allowed.');
  url.hash = ''; return url.href;
}
async function fetchPage(path) {
  const url = sourceUrl(path), hit = cache.get(url);
  if (hit && Date.now() - hit.time < 300000) return hit.data;
  if (pending.has(url)) return pending.get(url);
  const job = queue.then(async () => {
    await Bun.sleep(Math.max(0, 1000 - (Date.now() - lastStart))); lastStart = Date.now();
    let res;
    try { res = await fetch(url, {redirect:'manual', signal:AbortSignal.timeout(15000), headers:{'User-Agent':'TooniboyCatalogueResearch/1.0','Accept':'text/html'}}); }
    catch { throw new RequestError(502, 'Upstream connection failed or timed out.'); }
    if (!res.ok) { await res.body?.cancel(); throw new RequestError(502, `Upstream HTTP ${res.status}; redirects and access blocks are not bypassed.`); }
    if (!res.headers.get('content-type')?.includes('html')) { await res.body?.cancel(); throw new RequestError(502, 'Upstream did not return HTML.'); }
    const data = parsePage(await res.text(), url);
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(url, {time:Date.now(), data}); return data;
  });
  queue = job.catch(() => {}); pending.set(url, job);
  try { return await job; } finally { pending.delete(url); }
}
const json = (data, status=200) => Response.json(data,{status});
const port = Number(process.env.PORT || 5001);
export async function handleRequest(req) {
  try {
    if (req.method !== 'GET') return json({success:false,error:'GET only'},405);
    const u = new URL(req.url), p = u.pathname, q = u.searchParams;
    if (p === '/ping' || p === '/') return json({success:true,source:ORIGIN,port});
    if (p === '/api/v1/home') { const data = await fetchPage('/home'); return json({success:true,data:{catalogue:data.catalogue,episodes:data.episodes}}); }
    if (p === '/api/v1/page' || p === '/api/v1/embeds') {
      let targetPath = q.get('path') || '/home';
      if (q.has('season')) {
        const season = Number(q.get('season'));
        if (!Number.isInteger(season) || season < 1 || season > 500)
          throw new RequestError(400, 'season must be an integer between 1 and 500');
        const info = routeInfo(targetPath, ORIGIN);
        if (!info || (info.kind !== 'series' && info.kind !== 'season'))
          throw new RequestError(400, 'season requires a series path');
        targetPath = `/series/${info.slug}/season/${season}`;
      }
      const data = await fetchPage(targetPath);
      return json({success:true,data:p.endsWith('/embeds') ? data.iframes : data,note:'Static HTML only. iframe URLs are unverified; empty results are possible.'});
    }
    if (p === '/api/v1/search') {
      const page = Number(q.get('page') ?? 1);
      const kind = q.get('kind') || 'all';
      const path = searchPath(q.get('q'), page, kind);
      if (!path)
        throw new RequestError(400, 'Supply q, page 1-100 and kind all, movie or series.');
      const result = await fetchPage(path);
      const data = result.titles.filter(item => kind === 'all' || item.kind === kind);
      const { totalPages, hasNextPage } = result.pagination;
      return json({success:true,page,totalPages,hasNextPage,count:data.length,data});
    }
    const category = p.replace('/api/v1/','');
    if (!Object.hasOwn(categories,category) || p !== `/api/v1/${category}`) return json({success:false,error:'Unknown endpoint'},404);
    const page = Number(q.get('page') || 1);
    if (!Number.isInteger(page) || page < 1 || page > 100) throw new RequestError(400,'page must be an integer between 1 and 100');
    const path = page === 1 ? categories[category] : `${categories[category].replace(/\/$/,'')}?page=${page}&type=all`;
    const result = await fetchPage(path);
    const data = result.catalogue.filter(x => !/^random/i.test(x.section));
    const { totalPages, hasNextPage } = result.pagination;
    return json({success:true,category,page,totalPages,hasNextPage,count:data.length,data});
  } catch (e) { return json({success:false,error:e instanceof RequestError?e.message:'Unexpected scraper error'},e instanceof RequestError?e.status:500); }
}

