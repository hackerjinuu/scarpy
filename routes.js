export function searchPath(query, page = 1) {
  const q = query?.trim();
  if (!q || q.length > 150 || !Number.isInteger(page) || page < 1 || page > 100) return null;
  const params = new URLSearchParams({ q });
  if (page > 1) params.set('page', String(page));
  return '/s?' + params;
}

export function routeInfo(raw, base) {
  if (!raw) return null;
  try {
    const url = new URL(raw, base);
    if (url.origin !== new URL(base).origin || url.username || url.password) return null;
    const title = url.pathname.match(/^\/(movies|series)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
    if (title) return { kind: title[1] === 'movies' ? 'movie' : 'series', slug: title[2], path: '/' + title[1] + '/' + title[2] };
    const ep = url.pathname.match(/^\/episode\/([a-z0-9]+(?:-[a-z0-9]+)*)-([1-9]\d{0,2})x([1-9]\d{0,3})\/?$/);
    if (!ep || +ep[3] > 5000) return null;
    return { kind: 'episode', slug: ep[1], season: +ep[2], episode: +ep[3], path: url.pathname };
  } catch { return null; }
}
