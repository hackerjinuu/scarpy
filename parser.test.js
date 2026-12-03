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
