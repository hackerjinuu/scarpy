import { routeInfo } from './routes.js';
import { load } from 'cheerio';
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
function belongsToSeries(episodeSlug, seriesSlug) {
  if (!episodeSlug || !seriesSlug) return false;
  return episodeSlug === seriesSlug
    || seriesSlug.startsWith(`${episodeSlug}-`)
    || episodeSlug.startsWith(`${seriesSlug}-`);
}
export function httpUrl(raw, base) {
  if (!raw) return null;
  try { const u = new URL(raw, base); return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function parsePage(html, base) {
  const $ = load(html);
  const catalogue = [], episodes = [], iframes = [];
  const seen = new Set();
  let section = 'Catalogue';
  $('h1,h2,h3,h4,h5').each((_, el) => {
    const heading = $(el), name = clean(heading.text());
    if (/^(latest (series|movies|episodes)|random (series|movies)|watch history|schedule\s*\/\s*timing)$/i.test(name)) { section = name; return; }
    const isEpisode = /^S\s*\d+\s*\|\s*E\s*\d+$/i.test(name);
    if (!isEpisode && el.tagName !== 'h2') return;
    if (!name || /schedule/i.test(name)) return;
    // Find the nearest shared card containing this heading and a poster.
    let card = heading;
    for (let i = 0; i < 6 && !card.find('img').length; i++) {
      const parent = card.parent();
      if (!parent.length || parent.find('h2,h5').length > 1 || parent.is('body,html')) return;
      card = parent;
    }
    const img = card.find('img').first();
    if (!img.length) return;
    const poster = httpUrl(img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src'), base);
    const title = isEpisode ? clean(img.attr('alt')) || name : name;
    const rating = clean(card.text()).match(/TMDB\s*(\d+(?:\.\d+)?)/i);
    const links = [card.attr('href'), card.closest('a[href]').attr('href'), ...card.find('a[href]').map((_, a) => $(a).attr('href')).get()];
    const pageUrl = links.map(x => httpUrl(x, base)).find(x => x && new URL(x).origin === new URL(base).origin && x !== base && !/\.(jpg|png|webp|jpeg|svg)(\?|$)/i.test(x)) || null;
    const key = `${section}:${pageUrl || title}:${isEpisode ? name : ''}`;
    if (seen.has(key)) return; seen.add(key);
    const item = { title, poster, rating: rating ? Number(rating[1]) : null, pageUrl, section };
    if (isEpisode) { const [, season, episode] = name.match(/S\s*(\d+)\s*\|\s*E\s*(\d+)/i); episodes.push({...item, season: Number(season), episode: Number(episode)}); }
    else catalogue.push(item);
  });
  $('iframe').each((_, el) => {
    const frame = $(el);
    const url = httpUrl(frame.attr('data-src') || frame.attr('src'), base);
    if (!url || /(^|\.)a-ads\.com$/i.test(new URL(url).hostname)) return;
    if (!iframes.some(f => f.url === url)) iframes.push({url, title: clean(frame.attr('title')) || null, verifiedVideo: false});
  });
  const page = routeInfo(base, base);
  const titles = new Map(), episodeLinks = new Map();
  const cards = new Map(catalogue.map(card => [routeInfo(card.pageUrl, base)?.path, card]));
  $('a[href]').each((_, el) => {
    const link = $(el);
    const info = routeInfo(link.attr('href'), base);
    if (!info) return;
    if (info.kind === 'episode') {
      if (page?.kind === 'series' || page?.kind === 'season') {
        const inEpisodeSection = link.closest('#episode_by_temp, .section.episodes').length > 0;
        if (inEpisodeSection || belongsToSeries(info.slug, page.slug))
          episodeLinks.set([info.season, info.episode].join(':'), info);
      }
      return;
    }
    if (info.kind === 'season') return;
    const container = link.closest('section');
    const section = clean(container.find('> h2, > h3, > header h2, > header h3').first().text());
    if (/^random\b/i.test(section)) return;
    const img = link.find('img').first();
    const card = cards.get(info.path);
    if (/^random\b/i.test(card?.section || '')) return;
    const title = card?.title || clean(link.attr('title') || link.find('h2,h3').first().text() ||
      img.attr('alt') || link.text());
    const poster = card?.poster || httpUrl(img.attr('data-src') || img.attr('src'), base);
    const existing = titles.get(info.path);
    titles.set(info.path, { ...info, title: existing?.title || title, poster: existing?.poster || poster,
      rating: card?.rating ?? null, section: card?.section || 'Search', pageUrl: new URL(info.path, base).href });
  });
  const seasons = [];
  const seenSeasons = new Set();
  $('[data-season][data-url], .season-btn[data-url]').each((_, el) => {
    const btn = $(el);
    const info = routeInfo(btn.attr('data-url'), base);
    const season = Number(btn.attr('data-season') || info?.season);
    if (!info || !Number.isInteger(season) || season < 1 || seenSeasons.has(season)) return;
    seenSeasons.add(season);
    seasons.push({ season, path: info.path, url: new URL(info.path, base).href });
  });
  let currentPage = 1;
  try {
    const basePage = Number(new URL(base).searchParams.get('page'));
    if (Number.isInteger(basePage) && basePage >= 1) currentPage = basePage;
  } catch {}
  let maxPage = 0;
  let hasNextLink = false;
  $('.pagination a[href], .pagination .page-link').each((_, el) => {
    const node = $(el);
    const text = clean(node.text());
    if (/^next\b/i.test(text)) hasNextLink = true;
    const href = node.attr('href');
    if (href) {
      const linkUrl = httpUrl(href, base);
      const p = linkUrl ? Number(new URL(linkUrl).searchParams.get('page')) : NaN;
      if (Number.isInteger(p) && p >= 1) {
        if (node.hasClass('current')) currentPage = p;
        if (p > maxPage) maxPage = p;
      }
    }
    if (/^\d+$/.test(text)) {
      const n = Number(text);
      if (node.hasClass('current')) currentPage = n;
      if (n > maxPage) maxPage = n;
    }
  });
  const totalPages = maxPage || 1;
  const pagination = { currentPage, totalPages, hasNextPage: hasNextLink || currentPage < totalPages };
  return { catalogue, episodes, iframes, page, titles: [...titles.values()], episodeLinks: [...episodeLinks.values()], seasons, pagination };
}
