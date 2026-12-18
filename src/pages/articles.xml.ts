import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE, EDITOR } from '../site';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async ({ site }) => {
  const base = site!.toString().replace(/\/$/, '');
  const entries = (await getCollection('articles', (a) => !a.data.draft)).sort((a, b) => b.data.published.valueOf() - a.data.published.valueOf());
  const items = entries.map((e) => `    <item>
      <title>${esc(e.data.title)}</title>
      <link>${base}/articles/${e.id}</link>
      <guid isPermaLink="true">${base}/articles/${e.id}</guid>
      <pubDate>${e.data.published.toUTCString()}</pubDate>
      <dc:creator>${esc(EDITOR.name)}</dc:creator>
      <description>${esc(e.data.description)}</description>
    </item>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${esc(SITE.name)} articles</title>
    <link>${base}/articles/</link>
    <atom:link href="${base}/articles.xml" rel="self" type="application/rss+xml" />
    <description>A weekly article on making games with AI, from the team behind the ${esc(SITE.name)} rankings.</description>
    <language>en</language>
${items.join('\n')}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
