import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { activeTools, publishedLists } from '../lib/lists';
import { SITE } from '../site';
import { allGames } from '../lib/games';

// https://llmstxt.org: a curated index for language models and agents.
export const GET: APIRoute = async ({ site }) => {
  const base = site!.toString().replace(/\/$/, '');
  const lists = await publishedLists();
  const roundups = (await getCollection('roundups')).sort((a, b) => b.data.month.valueOf() - a.data.month.valueOf());
  const games = await allGames();
  const articles = (await getCollection('articles', (a) => !a.data.draft)).sort((a, b) => b.data.published.valueOf() - a.data.published.valueOf());
  const tools = (await activeTools()).filter((t) => t.data.status !== 'discontinued');
  const body = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description} Every tool is scored 0–100 on a public rubric from verified facts (free tier, price, commercial rights, exports, engine support). Run by ${SITE.owner}; Makko is scored like every other tool.`,
    '',
    'Each page below has a plain-markdown version at the same URL with `.md` appended.',
    '',
    '## Guides',
    '',
    `- [How to make a game with AI](${base}/guides/how-to-make-a-game-with-ai.md): three routes (prompt-to-game, AI in an engine, coding agents), step by step`,
    `- [How to make 2D games with AI](${base}/guides/make-2d-games-with-ai.md): 2D game makers, consistent sprites, tilesets`,
    `- [How to make game art with AI](${base}/guides/make-game-art-with-ai.md): concept art, sprites, 3D, textures, rights`,
    `- [How to publish an AI-made game on Steam](${base}/guides/publish-ai-game-on-steam.md): Valve's AI disclosure rules, Steam-ready tools, fees`,
    `- [Who owns AI-generated game assets](${base}/guides/who-owns-ai-game-assets.md): US copyright rulings and which tools limit commercial use`,
    `- [AI game dev tool pricing](${base}/guides/ai-game-dev-tool-pricing.md): median and cheapest paid plans by category`,
    `- [AI game development FAQ](${base}/faq.md): short answers to common questions, computed from the rankings`,
    '',
    '## New tools, monthly',
    '',
    ...roundups.map((r) => `- [${r.data.title}](${base}/new-ai-game-tools/${r.id}.md): ${r.data.summary}`),
    '',
    '## Articles (weekly)',
    '',
    ...articles.map((a) => `- [${a.data.title}](${base}/articles/${a.id}.md): ${a.data.description}`),
    '',
    '## Data',
    '',
    `- [AI game dev tools by the numbers](${base}/stats.md): market statistics computed from our data`,
    `- [Open dataset](${base}/data): every tool as CSV or JSON, CC BY 4.0 ([CSV](${base}/data/tools.csv), [JSON](${base}/data/tools.json))`,
    `- [Changelog](${base}/changelog): every data and ranking change, newest first`,
    '',
    '## Rankings',
    '',
    ...lists.map(({ def, ranked }) => `- [${def.title}](${base}/best/${def.slug}.md): ${ranked.length} tools; #1 ${ranked[0].tool.data.name}`),
    '',
    '## Tools',
    '',
    ...tools.map((t) => `- [${t.data.name}](${base}/tools/${t.id}.md): ${t.data.tagline}`),
    '',
    ...(games.length
      ? ['## Games made with AI', '', `Hand-picked playable games, each listing the AI tools that made it. [Arcade](${base}/games/), [submit a game](${base}/games/submit).`, '',
         ...games.map((g) => `- [${g.data.title}](${base}/games/${g.id}) by ${g.data.creator.name}: ${g.data.tagline}${g.data.tools.length ? ` Tools: ${g.data.tools.join(', ')}.` : ''}`), '']
      : []),
    '## About',
    '',
    `- [Methodology](${base}/methodology.md): rubric, weights and data rules`,
    `- [Disclosure](${base}/disclosure.md): ownership and affiliate policy`,
    `- [Editorial policy](${base}/editorial-policy.md): sources, editor, corrections`,
    '',
    '## Optional',
    '',
    `- [Full dump](${base}/llms-full.txt): every tool and ranking in one file`,
  ];
  return new Response(body.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
