import { defineCollection, z } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { FEATURE_VALUES, featuresFor } from './lib/features';

// Every fact on the site comes from these schemas. Automation agents edit the YAML files;
// anything that doesn't validate fails the build.

export const CATEGORIES = [
  'game-maker', // prompt-to-game platforms and AI-first engines
  'art-2d', // sprites, pixel art, concept art, tilesets
  'art-3d', // text/image to 3D models
  'texture', // PBR materials and textures
  'animation', // motion capture, rigging, sprite animation
  'code', // coding assistants, engine agents, MCP servers
  'voice', // text to speech, voice design
  'music',
  'sfx',
  'npc', // conversational characters and NPC runtimes
] as const;

export const ENGINES = ['unity', 'unreal', 'godot', 'roblox', 'blender', 'aseprite', 'web'] as const;

export const EXPORTS = [
  'web', 'windows', 'mac', 'linux', 'ios', 'android', 'steam',
  'png', 'webp', 'sprite-sheet', 'gif', 'glb', 'fbx', 'obj', 'usdz', 'pbr-maps', 'bvh',
  'mp3', 'wav', 'source-code',
] as const;

const tools = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/tools' }),
  schema: z.object({
    name: z.string(),
    url: z.string().url(),
    tagline: z.string().max(120),
    description: z.string(),
    best_for: z.string(),
    categories: z.array(z.enum(CATEGORIES)).min(1),
    tags: z.array(z.string()).default([]),
    status: z.enum(['active', 'beta', 'research', 'discontinued']).default('active'),
    successor: z.string().optional(), // slug of the tool that replaced a discontinued one
    platforms: z.array(z.enum(['web', 'desktop', 'plugin', 'api', 'cli', 'self-hosted'])).default([]),
    engines: z.array(z.enum(ENGINES)).default([]),
    // Empty means "not yet verified", never "none".
    exports: z.array(z.enum(EXPORTS)).default([]),
    skill_level: z.enum(['beginner', 'intermediate', 'advanced']),
    pricing: z.object({
      model: z.enum(['free', 'freemium', 'trial', 'paid', 'one-time', 'open-source', 'bundled']),
      free_tier: z.enum(['yes', 'limited', 'trial', 'no', 'unknown']),
      starting_price_usd: z.number().nullable().default(null),
      notes: z.string().optional(),
    }),
    license: z.object({
      commercial_use: z.enum(['yes', 'paid-plans', 'restricted', 'no', 'unknown']).default('unknown'),
      open_source: z.boolean().default(false),
      notes: z.string().optional(),
    }),
    // Capability checklist (src/lib/features.ts). A missing key means "not yet verified".
    features: z.record(z.string(), z.enum(FEATURE_VALUES)).default({}),
    feature_notes: z.record(z.string(), z.string()).default({}),
    plans: z
      .array(
        z.object({
          name: z.string(),
          price_usd: z.number().nullable(), // monthly; 0 for free, null for custom pricing
          period: z.enum(['free', 'month', 'year', 'one-time', 'usage', 'custom']),
          includes: z.string().max(120).optional(),
        }),
      )
      .default([]),
    affiliate: z
      .object({
        url: z.string().url().optional(), // our referral link, filled in once the program approves us
        program: z.string(),
        network: z.string().optional(), // PartnerStack, Impact, Rewardful, in-house…
        signup: z.string().url().optional(), // where a publisher applies
        commission: z.string().optional(),
        cookie: z.string().optional(),
      })
      .optional(),
    // What the badge and share card lead with: the tool's best list placement, or just its score when that
    // placement describes the wrong thing about the tool.
    badge_headline: z.enum(['placement', 'score']).default('placement'),
    sponsored: z.boolean().default(false),
    makko_owned: z.boolean().default(false),
    // Set only after a published hands-on test. Never estimated.
    hands_on: z
      .object({
        score: z.number().min(0).max(10),
        test: z.string(),
        date: z.coerce.date(),
      })
      .optional(),
    sources: z.array(z.string().url()).default([]),
    needs_verification: z.array(z.string()).default([]),
    last_verified: z.coerce.date(),
  }).superRefine((t, ctx) => {
    const allowed = new Set(featuresFor(t.categories).map((f) => f.key));
    for (const k of Object.keys(t.features)) {
      if (!allowed.has(k)) ctx.addIssue({ code: 'custom', path: ['features', k], message: `"${k}" is not a feature of this tool's categories` });
    }
  }),
});

const tests = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tests' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    prompt: z.string(),
    tools: z.array(z.string()),
    status: z.enum(['planned', 'running', 'published']),
    date: z.coerce.date(),
  }),
});

const changelog = defineCollection({
  loader: file('./src/data/changelog.yaml'),
  schema: z.object({
    date: z.coerce.date(),
    title: z.string(),
    body: z.string(),
    tools: z.array(z.string()).default([]),
  }),
});

const roundups = defineCollection({
  loader: file('./src/data/roundups.yaml'),
  schema: z.object({
    month: z.coerce.date(),
    published: z.coerce.date(),
    title: z.string(),
    summary: z.string(),
    intro: z.string(),
    added: z.array(z.object({ tool: z.string(), note: z.string() })).default([]),
    news: z
      .array(
        z.object({
          name: z.string(),
          date: z.coerce.date(),
          url: z.string().url(),
          source: z.string().url(),
          tool: z.string().optional(), // slug, when the tool is listed here
          summary: z.string(),
        }),
      )
      .default([]),
    watch: z.array(z.string()).default([]),
  }),
});

// Games made with AI tools, shown at /games/. A file exists only once Tony has approved the game:
// submissions arrive as GitHub issues (or email) and an approved one becomes a YAML file here.
const games = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/games' }),
  schema: z.object({
    title: z.string(),
    tagline: z.string().max(140),
    description: z.string(),
    // How it was made, in the maker's words where possible. Shown on the game page.
    how_made: z.string().optional(),
    creator: z.object({ name: z.string(), url: z.string().url().optional() }),
    // Where the game lives. embed_url is set only when the host allows it in an iframe
    // (itch.io's html-classic.itch.zone URL, a Makko play link, or /games/<slug>/play/ for builds we host).
    play_url: z.string().url(),
    embed_url: z.string().optional(),
    aspect: z.enum(['16:9', '4:3', '1:1', '9:16']).default('16:9'),
    cover: z.string().optional(), // /games/<slug>/cover.png or an https URL
    genre: z.string().optional(),
    // Slugs from src/content/tools; tools we don't list yet go in other_tools by name.
    tools: z.array(z.string()).default([]),
    other_tools: z.array(z.string()).default([]),
    made_by_makko_team: z.boolean().default(false),
    featured: z.boolean().default(false),
    added: z.coerce.date(),
    submission: z.string().url().optional(), // the GitHub issue it came from
  }),
});

// Weekly editorial articles (/articles/<slug>), one Markdown file each. See docs/editorial-calendar.md.
const articles = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().max(110),
    description: z.string().max(170), // meta description and the article's summary line
    kind: z.enum(['analysis', 'data', 'how-to', 'news', 'opinion', 'interview']),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    answer: z.string(), // the direct answer box at the top, 2 to 4 sentences
    tools: z.array(z.string()).default([]), // tool slugs the article covers; Makko is disclosed when listed
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    draft: z.boolean().default(false), // drafts build nowhere
  }),
});

export const collections = { tools, tests, changelog, roundups, articles, games };
