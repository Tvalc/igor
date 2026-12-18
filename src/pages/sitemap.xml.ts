import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { activeTools, comparisonPairs, publishedLists, toolsWithAlternatives } from '../lib/lists';
import { isoDate } from '../lib/format';
import { GUIDES } from '../site';
import { allGames } from '../lib/games';

export const GET: APIRoute = async ({ site }) => {
  const base = site!.toString().replace(/\/$/, '');
  const tools = await activeTools();
  const newest = isoDate(new Date(Math.max(...tools.map((t) => t.data.last_verified.valueOf()))));
  const urls: { loc: string; lastmod: string }[] = [];
  const add = (path: string, lastmod = newest) => urls.push({ loc: base + path, lastmod });

  for (const p of ['/', '/best/', '/tools/', '/compare/', '/methodology', '/disclosure', '/about', '/editorial-policy', '/stats', '/data', '/badges', '/faq']) add(p);
  for (const g of GUIDES) add(`/guides/${g}`);
  const log = (await getCollection('changelog')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
  if (log.length) add('/changelog', isoDate(log[0].data.date));
  const roundups = (await getCollection('roundups')).sort((a, b) => b.data.published.valueOf() - a.data.published.valueOf());
  if (roundups.length) add('/new-ai-game-tools/', isoDate(roundups[0].data.published));
  for (const r of roundups) add(`/new-ai-game-tools/${r.id}`, isoDate(r.data.published));
  const articles = (await getCollection('articles', (a) => !a.data.draft)).sort((a, b) => b.data.published.valueOf() - a.data.published.valueOf());
  if (articles.length) add('/articles/', isoDate(articles[0].data.updated ?? articles[0].data.published));
  for (const a of articles) add(`/articles/${a.id}`, isoDate(a.data.updated ?? a.data.published));
  for (const { def } of await publishedLists()) add(`/best/${def.slug}`);
  const withAlts = await toolsWithAlternatives();
  for (const t of tools) {
    add(`/tools/${t.id}`, isoDate(t.data.last_verified));
    if (withAlts.has(t.id)) add(`/alternatives/${t.id}`, isoDate(t.data.last_verified));
  }
  for (const slug of (await comparisonPairs()).keys()) add(`/compare/${slug}`);
  const tests = (await getCollection('tests')).filter((t) => t.data.status === 'published');
  if (tests.length) add('/tests/');
  for (const t of tests) add(`/tests/${t.id}`, isoDate(t.data.date));
  // The arcade is indexed once it has a game; the submit page goes with it.
  const games = await allGames();
  if (games.length) {
    add('/games/', isoDate(new Date(Math.max(...games.map((g) => g.data.added.valueOf())))));
    add('/games/submit');
  }
  for (const g of games) add(`/games/${g.id}`, isoDate(g.data.added));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
