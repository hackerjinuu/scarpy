export function searchPath(query, page = 1, kind = 'all') {
  const q = query?.trim();
  if (!q || q.length > 150 || !Number.isInteger(page) || page < 1 || page > 100) return null;
  if (!['all', 'movie', 'series'].includes(kind)) return null;
  const params = new URLSearchParams({ q });
  if (kind === 'series') params.set('type', 'series');
  else if (kind === 'movie') params.set('type', 'movies');
  if (page > 1) params.set('page', String(page));
  return '/s?' + params;
}

export function routeInfo(raw, base) {
  if (!raw) return null;
  try {
    const url = new URL(raw, base);
    if (url.origin !== new URL(base).origin || url.username || url.password) return null;
    const seasonMatch = url.pathname.match(/^\/series\/([^/]+?)\/season\/([1-9]\d{0,2})\/?$/);
    if (seasonMatch) {
      const slug = seasonMatch[1];
      const season = +seasonMatch[2];
      if (!slug || /^\s*$/.test(slug) || season > 500) return null;
      return {
        kind: 'season',
        slug,
        season,
        seriesPath: '/series/' + slug,
        path: '/series/' + slug + '/season/' + season,
      };
    }
    const title = url.pathname.match(/^\/(movies|series)\/([^/]+?)\/?$/);
    if (title) {
      const slug = title[2];
      if (!slug || /^\s*$/.test(slug)) return null;
      return { kind: title[1] === 'movies' ? 'movie' : 'series', slug, path: '/' + title[1] + '/' + slug };
    }
    const ep = url.pathname.match(/^\/episode\/([^/]+?)-(\d{1,3})x(\d{1,4})\/?$/);
    if (!ep || !ep[1] || /^\s*$/.test(ep[1]) || +ep[2] > 500 || +ep[3] > 5000) return null;
    return { kind: 'episode', slug: ep[1], season: +ep[2], episode: +ep[3], path: url.pathname };
  } catch { return null; }
}
