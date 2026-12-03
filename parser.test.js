import { test, expect } from 'bun:test';
import { parsePage } from './parser.js';
test('catalogue, episode and static iframe extraction', () => {
 const html = `<h3>Latest Series</h3><article><h2>Example</h2><p>TMDB 8.5</p><img src="/poster.jpg"><a href="/example">View Series</a></article><h3>Latest Episodes</h3><article><img alt="Example 1x2" src="/ep.jpg"><h5>S 1 | E 2</h5></article><iframe src="https://acceptable.a-ads.com/123"></iframe><iframe src="https://example.org/embed/demo"></iframe>`;
 const data = parsePage(html,'https://tooniboy.xyz/home');
 expect(data.catalogue[0]).toMatchObject({title:'Example',rating:8.5,pageUrl:'https://tooniboy.xyz/example'});
 expect(data.episodes[0]).toMatchObject({season:1,episode:2});
 expect(data.iframes).toEqual([{url:'https://example.org/embed/demo',title:null,verifiedVideo:false}]);
});

import { searchPath, routeInfo } from './routes.js';
const origin = 'https://tooniboy.xyz';
const movie = '/movies/dragon-ball-super-super-hero';
const series = '/series/the-laid-off-cheat-granting-mage-enjoys-a-second-lease-on-life';
test('search uses the query endpoint and keeps special characters inside q', () => {
  expect(searchPath('mas')).toBe('/s?q=mas');
  expect(searchPath('A & B')).toBe('/s?q=A+%26+B');
  expect(searchPath('  ')).toBeNull();
});
test('distinct title links are typed and duplicates or external links excluded', () => {
  const data = parsePage('<a href="'+movie+'">Dragon Ball</a><a href="'+movie+'/">duplicate</a><a href="'+series+'">Mage</a><a href="https://other.example/series/no">No</a>',origin+'/s?q=mas');
  expect(data.titles.map(x=>[x.kind,x.path])).toEqual([['movie',movie],['series',series]]);
  expect(routeInfo(origin+movie,origin).kind).toBe('movie');
  expect(routeInfo(origin+series,origin).kind).toBe('series');
});
test('series lists only its own numbered episode links', () => {
  const data = parsePage('<a href="/episode/mashle-magic-and-muscles-2x1/">Play</a><a href="/episode/other-2x1/">other</a>',origin+'/series/mashle-magic-and-muscles');
  expect(data.episodeLinks).toHaveLength(1);
  expect(data.episodeLinks[0]).toMatchObject({season:2,episode:1});
});
test('series with suffix slug matches base episode slugs and extracts seasons', () => {
  const html = `
    <a class="season-btn active" data-season="1" data-url="/series/one-piece-dub-sub/season/1">Season 1</a>
    <a class="season-btn" data-season="2" data-url="/series/one-piece-dub-sub/season/2">Season 2</a>
    <ul id="episode_by_temp"><a href="/episode/one-piece-1x6/">1x6</a></ul>
    <a href="/episode/unrelated-1x1/">unrelated</a>`;
  const data = parsePage(html, origin + '/series/one-piece-dub-sub');
  expect(data.seasons).toHaveLength(2);
  expect(data.seasons[1]).toMatchObject({ season: 2, path: '/series/one-piece-dub-sub/season/2' });
  expect(data.episodeLinks).toHaveLength(1);
  expect(data.episodeLinks[0]).toMatchObject({ slug: 'one-piece', season: 1, episode: 6, path: '/episode/one-piece-1x6/' });
});
test('season fragment pages parse episode links and page metadata', () => {
  const html = `<li><article><img src="/ep.jpg"><h5>S 2 | E 62</h5><a href="/episode/one-piece-2x62/">View</a></article></li>`;
  const data = parsePage(html, origin + '/series/one-piece-dub-sub/season/2');
  expect(data.page).toMatchObject({ kind: 'season', slug: 'one-piece-dub-sub', season: 2 });
  expect(data.episodeLinks).toHaveLength(1);
  expect(data.episodeLinks[0]).toMatchObject({ slug: 'one-piece', season: 2, episode: 62 });
});
test('slugs with punctuation or unicode are included in titles and episodeLinks', () => {
  const html = `
    <a href="/series/dragon-ball-super:-beerus">Dragon Ball Super: Beerus</a>
    <a href="/series/even-though-i'm-a-super-timid-noble-girl,-i-accepted-the-bet-from-my-cunning-fianc%C3%A9">Timid</a>
    <a href="/episode/dragon-ball-super:-beerus-1x4/">Ep 4</a>`;
  const searchData = parsePage(html, origin + '/s?q=dragon');
  expect(searchData.titles.map(x => x.path)).toEqual([
    '/series/dragon-ball-super:-beerus',
    "/series/even-though-i'm-a-super-timid-noble-girl,-i-accepted-the-bet-from-my-cunning-fianc%C3%A9",
  ]);
  const seriesData = parsePage(html, origin + '/series/dragon-ball-super:-beerus');
  expect(seriesData.episodeLinks).toHaveLength(1);
  expect(seriesData.episodeLinks[0]).toMatchObject({ season: 1, episode: 4 });
});
test('searchPath applies type filter when kind is series or movie', () => {
  expect(searchPath('dragon ball', 1, 'series')).toBe('/s?q=dragon+ball&type=series');
  expect(searchPath('dragon ball', 2, 'movie')).toBe('/s?q=dragon+ball&type=movies&page=2');
});
test('pagination extracts currentPage, totalPages and hasNextPage', () => {
  const pagedHtml = `<nav class="navigation pagination"><div class="nav-links">
    <a class="page-link current" href="/s?q=dragon&page=1">1</a>
    <a class="page-link" href="/s?q=dragon&page=2">2</a>
    <a class="page-link" href="/s?q=dragon&page=47">47</a>
    <a href="/s?q=dragon&page=2">NEXT</a>
  </div></nav>`;
  expect(parsePage(pagedHtml, origin + '/s?q=dragon').pagination).toEqual({
    currentPage: 1,
    totalPages: 47,
    hasNextPage: true,
  });
  const lastHtml = `<nav class="navigation pagination"><div class="nav-links">
    <a class="page-link" href="/s?q=dragon&page=1">1</a>
    <a class="page-link current" href="/s?q=dragon&page=2">2</a>
  </div></nav>`;
  expect(parsePage(lastHtml, origin + '/s?q=dragon&page=2').pagination).toEqual({
    currentPage: 2,
    totalPages: 2,
    hasNextPage: false,
  });
  expect(parsePage('<div>no nav</div>', origin + '/s?q=one+piece').pagination).toEqual({
    currentPage: 1,
    totalPages: 1,
    hasNextPage: false,
  });
});
