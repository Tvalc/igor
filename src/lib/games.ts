import { getCollection, type CollectionEntry } from 'astro:content';
import type { Tool } from './score';

export type Game = CollectionEntry<'games'>;

/** Approved games, featured first, then newest. */
export async function allGames(): Promise<Game[]> {
  return (await getCollection('games')).sort(
    (a, b) => Number(b.data.featured) - Number(a.data.featured) || b.data.added.valueOf() - a.data.added.valueOf(),
  );
}

/** Games that list this tool, newest first. */
export async function gamesUsing(toolId: string): Promise<Game[]> {
  return (await allGames()).filter((g) => g.data.tools.includes(toolId));
}

/** The listed tools a game used, in the order the maker gave them. */
export async function toolsOf(game: Game): Promise<Tool[]> {
  const tools = await getCollection('tools');
  return game.data.tools.map((id) => tools.find((t) => t.id === id)).filter((t): t is Tool => Boolean(t));
}

/** Every tool name a game used, listed or not. */
export const toolNames = (game: Game, tools: Tool[]) => [...tools.map((t) => t.data.name), ...game.data.other_tools];

export const ASPECT_CLASS: Record<string, string> = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  '9:16': 'aspect-[9/16] max-h-[80vh] mx-auto',
};

/** Hue for the title-card fallback when a game has no cover. */
export function coverHue(title: string) {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 360;
}

export const SUBMIT_REPO = 'Tvalc/igor';
