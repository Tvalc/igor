// Turns an approved "Submit a game" issue into src/content/games/<slug>.yaml (and downloads its cover).
// Run by .github/workflows/approve-game.yml when the "game: approved" label is added.
// Input comes from env: ISSUE_BODY, ISSUE_URL. Prints the new slug. The issue text is untrusted:
// it is only ever parsed as data here, never passed to a shell.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';

const body = process.env.ISSUE_BODY ?? '';
const issueUrl = process.env.ISSUE_URL;

// Issue forms render each field as "### Label\n\nvalue". "_No response_" means empty.
const fields = {};
for (const part of body.split(/^### /m).slice(1)) {
  const nl = part.indexOf('\n');
  const label = part.slice(0, nl).trim();
  const value = part.slice(nl + 1).trim();
  fields[label] = value === '_No response_' ? '' : value;
}
const get = (prefix) => Object.entries(fields).find(([k]) => k.startsWith(prefix))?.[1] ?? '';

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const url = (s, name, required = false) => {
  if (!s) return required ? fail(`${name} is required`) : undefined;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error();
    return u.toString();
  } catch {
    return fail(`${name} is not a valid URL: ${s}`);
  }
};

const title = get('Game title') || fail('Game title is required');
const slugBase = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'game';
let slug = slugBase;
for (let i = 2; existsSync(`src/content/games/${slug}.yaml`); i++) slug = `${slugBase}-${i}`;

// Match tools to our reviewed ones: "Name (slug)", a bare slug, or the tool's name.
const known = new Map();
for (const f of readdirSync('src/content/tools').filter((f) => f.endsWith('.yaml'))) {
  const id = f.replace(/\.yaml$/, '');
  known.set(id, parse(readFileSync(join('src/content/tools', f), 'utf8')).name);
}
const byName = new Map([...known].map(([id, name]) => [name.toLowerCase(), id]));
const tools = [];
const other = [];
for (const raw of get('AI tools').split(/[\n,]+/).map((s) => s.replace(/^[-*\s]+/, '').trim()).filter(Boolean)) {
  const m = raw.match(/\(([a-z0-9-]+)\)\s*$/);
  const id = (m && known.has(m[1]) && m[1]) || (known.has(raw.toLowerCase()) && raw.toLowerCase()) || byName.get(raw.replace(/\s*\(.*\)$/, '').toLowerCase());
  if (id) !tools.includes(id) && tools.push(id);
  else other.push(raw.replace(/\s*\([a-z0-9-]+\)$/, ''));
}

// Download the cover so the page doesn't depend on someone else's hotlink. Skip anything that isn't a small image.
let cover;
const coverUrl = url(get('Screenshot'), 'Cover image URL');
if (coverUrl) {
  try {
    const res = await fetch(coverUrl, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const type = res.headers.get('content-type') ?? '';
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[type.split(';')[0]];
    const buf = Buffer.from(await res.arrayBuffer());
    if (res.ok && ext && buf.length <= 5_000_000) {
      mkdirSync(`public/games/${slug}`, { recursive: true });
      writeFileSync(`public/games/${slug}/cover.${ext}`, buf);
      cover = `/games/${slug}/cover.${ext}`;
    } else console.error(`Cover skipped (${res.status} ${type}, ${buf.length} bytes)`);
  } catch (e) {
    console.error(`Cover skipped: ${e.message}`);
  }
}

const game = {
  title,
  tagline: (get('One-line pitch') || fail('One-line pitch is required')).slice(0, 140),
  description: get('About the game') || fail('About the game is required'),
  ...(get('How AI helped') ? { how_made: get('How AI helped') } : {}),
  creator: { name: get('Your name') || fail('Name is required'), ...(get('Your website') ? { url: url(get('Your website'), 'Website') } : {}) },
  play_url: url(get('Where people play'), 'Play URL', true),
  ...(get('Embeddable link') ? { embed_url: url(get('Embeddable link'), 'Embed URL') } : {}),
  ...(cover ? { cover } : {}),
  ...(get('Genre') ? { genre: get('Genre') } : {}),
  tools,
  ...(other.length ? { other_tools: other } : {}),
  added: new Date().toISOString().slice(0, 10),
  ...(issueUrl ? { submission: issueUrl } : {}),
};

mkdirSync('src/content/games', { recursive: true });
writeFileSync(`src/content/games/${slug}.yaml`, stringify(game, { lineWidth: 0 }));
console.log(slug);
