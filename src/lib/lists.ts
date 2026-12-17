import { getCollection } from 'astro:content';
import { rank, scoreTool, groupOf, type Group, type Scored, type Tool } from './score';

export interface ListDef {
  slug: string;
  title: string; // also the H1
  query: string; // the search phrase this page answers
  question: string; // lead FAQ question, phrased the way people ask it
  group: Group | 'mixed'; // 'mixed' lists score each tool with its own category's rubric
  features?: string | string[]; // categories whose feature checklists this list scores and shows
  blurb: string;
  filter: (t: Tool) => boolean;
  // Extra questions for this list, answered from the ranked data. Return false to skip one.
  faqs?: (ranked: Scored[]) => (Faq | false)[];
}

export interface Faq {
  q: string;
  a: string;
}

const has = (t: Tool, c: string) => (t.data.categories as string[]).includes(c);
const tag = (t: Tool, x: string) => t.data.tags.includes(x);
const engine = (t: Tool, e: string) => (t.data.engines as string[]).includes(e);
const feat = (t: Tool, k: string) => ['yes', 'partial'].includes(t.data.features[k] ?? '');
const nameList = (xs: Scored[], n = 4) => {
  const names = xs.slice(0, n).map((s) => s.tool.data.name);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};
const pick = (ranked: Scored[], f: (t: Tool) => boolean) => ranked.filter((s) => f(s.tool));
const freeOf = (ranked: Scored[]) => pick(ranked, (t) => t.data.pricing.free_tier === 'yes');
/** "X, Y and Z" (or a fallback sentence when nothing matches). */
const whoHas = (ranked: Scored[], f: (t: Tool) => boolean, yes: (names: string, n: number) => string, none: string) => {
  const hits = pick(ranked, f);
  return hits.length ? yes(nameList(hits), hits.length) : none;
};
const price = (t: Tool) => t.data.pricing.starting_price_usd;

export const LISTS: ListDef[] = [
  {
    slug: 'ai-game-makers', features: 'game-maker', title: 'Best AI Game Makers', question: 'What is the best AI game maker?',
    query: 'make a game with AI', group: 'maker',
    blurb: 'Platforms that turn a description into a playable game, from no-code prompt-to-game tools to AI-first engines.',
    filter: (t) => has(t, 'game-maker'),
  },
  {
    slug: '2d-game-makers', features: ['game-maker', 'art-2d'], title: 'Best AI Tools to Make 2D Games', question: 'What is the best AI tool to make a 2D game?',
    query: 'make 2D games with AI', group: 'maker',
    blurb: 'AI game makers that handle 2D games well, including tools that generate the sprites too.',
    filter: (t) => has(t, 'game-maker') && tag(t, '2d'),
  },
  {
    slug: 'no-code-ai-game-makers', features: 'game-maker', title: 'Best No-Code AI Game Makers', question: 'What is the best way to make a game with AI without coding?',
    query: 'make a game with AI without coding', group: 'maker',
    blurb: 'AI game makers you can use without writing a line of code.',
    filter: (t) => has(t, 'game-maker') && t.data.skill_level === 'beginner',
  },
  {
    slug: 'ai-game-art-generators', features: 'art-2d', title: 'Best AI Game Art Generators', question: 'What is the best AI tool to make game art?',
    query: 'make game art with AI', group: 'art',
    blurb: 'Tools for concept art, sprites, characters and in-game 2D art.',
    filter: (t) => has(t, 'art-2d'),
  },
  {
    slug: 'ai-sprite-generators', features: 'art-2d', title: 'Best AI Sprite & Pixel Art Generators', question: 'What is the best AI sprite generator?',
    query: 'AI sprite generator', group: 'art',
    blurb: 'Game-aware sprite tools: pixel art, sprite sheets, multi-direction characters and tilesets.',
    filter: (t) => has(t, 'art-2d') && (tag(t, 'sprites') || tag(t, 'pixel-art')),
  },
  {
    slug: 'ai-3d-model-generators', features: 'art-3d', title: 'Best AI 3D Model Generators for Games', question: 'What is the best AI 3D model generator for games?',
    query: 'AI 3D model generator for games', group: 'art',
    blurb: 'Text- and image-to-3D tools, judged on game-ready exports, rigging and licensing.',
    filter: (t) => has(t, 'art-3d') && !has(t, 'code'),
  },
  {
    slug: 'ai-texture-generators', features: 'texture', title: 'Best AI Texture & PBR Material Generators', question: 'What is the best AI texture generator for games?',
    query: 'AI texture generator for games', group: 'art',
    blurb: 'Tools that generate textures and tileable PBR materials.',
    filter: (t) => has(t, 'texture'),
  },
  {
    slug: 'ai-animation-tools', features: 'animation', title: 'Best AI Animation & Mocap Tools for Games', question: 'What is the best AI animation tool for games?',
    query: 'AI animation for games', group: 'art',
    blurb: 'Video-to-mocap, text-to-motion, AI-assisted keyframing and sprite animation.',
    filter: (t) => has(t, 'animation'),
  },
  {
    slug: 'ai-coding-tools-for-game-dev', features: 'code', title: 'Best AI Coding Tools for Game Development', question: 'What is the best AI coding tool for game development?',
    query: 'AI coding assistant for game development', group: 'code',
    blurb: 'Coding agents, editor assistants and MCP servers that write and edit game code.',
    filter: (t) => has(t, 'code'),
  },
  {
    slug: 'ai-for-unity', title: 'Best AI Tools for Unity', question: 'What is the best AI tool for Unity?',
    query: 'AI for Unity', group: 'mixed',
    blurb: 'AI that works inside or alongside the Unity Editor.',
    filter: (t) => engine(t, 'unity'),
  },
  {
    slug: 'ai-for-godot', title: 'Best AI Tools for Godot', question: 'What is the best AI tool for Godot?',
    query: 'AI for Godot', group: 'mixed',
    blurb: 'AI assistants, agents and MCP servers for the Godot engine.',
    filter: (t) => engine(t, 'godot'),
  },
  {
    slug: 'ai-for-unreal', title: 'Best AI Tools for Unreal Engine', question: 'What is the best AI tool for Unreal Engine?',
    query: 'AI for Unreal Engine', group: 'mixed',
    blurb: 'AI agents, plugins and MCP servers for Unreal Engine.',
    filter: (t) => engine(t, 'unreal'),
  },
  {
    slug: 'ai-voice-generators-for-games', features: 'voice', title: 'Best AI Voice Generators for Games', question: 'What is the best AI voice generator for games?',
    query: 'AI voice generator for games', group: 'audio',
    blurb: 'Text to speech and voice design for characters and dialogue.',
    filter: (t) => has(t, 'voice'),
  },
  {
    slug: 'ai-music-generators-for-games', features: 'music', title: 'Best AI Music Generators for Games', question: 'What is the best AI music generator for games?',
    query: 'AI music for games', group: 'audio',
    blurb: 'Soundtracks, loops and background music, judged on commercial rights.',
    filter: (t) => has(t, 'music'),
  },
  {
    slug: 'ai-sound-effect-generators', features: 'sfx', title: 'Best AI Sound Effect Generators', question: 'What is the best AI sound effect generator?',
    query: 'AI sound effects for games', group: 'audio',
    blurb: 'Text-to-SFX and sound design tools.',
    filter: (t) => has(t, 'sfx'),
  },
  {
    slug: 'ai-npc-tools', features: 'npc', title: 'Best AI NPC & Character Dialogue Tools', question: 'What is the best AI NPC tool?',
    query: 'AI NPC dialogue', group: 'audio',
    blurb: 'Runtimes and platforms for conversational, voiced game characters.',
    filter: (t) => has(t, 'npc'),
  },
  {
    slug: 'ai-browser-game-makers', features: 'game-maker', title: 'Best AI Browser Game Makers', question: 'What is the best AI tool to make a browser game?',
    query: 'make a browser game with AI', group: 'maker',
    blurb: 'AI game makers that publish playable web games you can share with a link.',
    filter: (t) => has(t, 'game-maker') && (t.data.exports.includes('web') || tag(t, 'browser') || engine(t, 'web')),
  },
  {
    slug: 'ai-mobile-game-makers', features: 'game-maker', title: 'Best AI Tools to Make Mobile Games', question: 'What is the best AI tool to make a mobile game?',
    query: 'make a mobile game with AI', group: 'maker',
    blurb: 'AI game makers whose games run on phones, in the mobile browser or as iOS and Android builds.',
    filter: (t) => has(t, 'game-maker') && (['yes', 'partial'].includes(t.data.features.mobile ?? '') || t.data.exports.some((e) => e === 'ios' || e === 'android')),
  },
  {
    slug: 'ai-multiplayer-game-makers', features: 'game-maker', title: 'Best AI Tools to Make Multiplayer Games', question: 'Can AI make a multiplayer game?',
    query: 'make a multiplayer game with AI', group: 'maker',
    blurb: 'AI game makers with built-in multiplayer, so friends can play together without a server of your own.',
    filter: (t) => has(t, 'game-maker') && ['yes', 'partial'].includes(t.data.features.multiplayer ?? ''),
  },
  {
    slug: 'free-ai-game-makers', features: 'game-maker', title: 'Best Free AI Game Makers', question: 'What is the best free AI game maker?',
    query: 'free AI game maker', group: 'maker',
    blurb: 'AI game makers with a real free tier or open-source license, so you can build and play a game without paying.',
    filter: (t) => has(t, 'game-maker') && t.data.pricing.free_tier === 'yes',
  },
  {
    slug: 'ai-3d-game-makers', features: 'game-maker', title: 'Best AI 3D Game Makers', question: 'Can AI make a 3D game?',
    query: 'make a 3D game with AI', group: 'maker',
    blurb: 'AI game makers that build 3D games, not just 2D ones.',
    filter: (t) => has(t, 'game-maker') && tag(t, '3d'),
  },
  {
    slug: 'ai-steam-game-makers', features: 'game-maker', title: 'Best AI Tools to Make a Steam Game', question: 'Can I make a Steam game with AI?',
    query: 'make a Steam game with AI', group: 'maker',
    blurb: 'AI game makers that export desktop builds you can ship on Steam.',
    filter: (t) => has(t, 'game-maker') && t.data.exports.includes('steam'),
  },
  // Genre lists: a genre-* tag means the vendor's own templates, tutorials or copy show that genre being built.
  {
    slug: 'ai-platformer-makers', features: 'game-maker', title: 'Best AI Tools to Make a Platformer', question: 'Can AI make a platformer game?',
    query: 'make a platformer with AI', group: 'maker',
    blurb: 'AI game makers whose own templates, tutorials or docs show platformers being built.',
    filter: (t) => has(t, 'game-maker') && tag(t, 'genre-platformer'),
  },
  {
    slug: 'ai-rpg-makers', features: 'game-maker', title: 'Best AI RPG Makers', question: 'What is the best AI tool to make an RPG?',
    query: 'make an RPG with AI', group: 'maker',
    blurb: 'AI game makers whose own templates, tutorials or docs show RPGs being built.',
    filter: (t) => has(t, 'game-maker') && tag(t, 'genre-rpg'),
  },
  {
    slug: 'ai-visual-novel-makers', features: 'game-maker', title: 'Best AI Visual Novel Makers', question: 'What is the best AI tool to make a visual novel?',
    query: 'make a visual novel with AI', group: 'maker',
    blurb: 'AI game makers whose own templates, tutorials or docs show visual novels being built.',
    filter: (t) => has(t, 'game-maker') && tag(t, 'genre-visual-novel'),
  },
  {
    slug: 'ai-puzzle-game-makers', features: 'game-maker', title: 'Best AI Tools to Make a Puzzle Game', question: 'Can AI make a puzzle game?',
    query: 'make a puzzle game with AI', group: 'maker',
    blurb: 'AI game makers whose own templates, tutorials or docs show puzzle games being built.',
    filter: (t) => has(t, 'game-maker') && tag(t, 'genre-puzzle'),
  },
  {
    slug: 'ai-shooter-game-makers', features: 'game-maker', title: 'Best AI Tools to Make a Shooter', question: 'Can AI make a shooter game?',
    query: 'make a shooter game with AI', group: 'maker',
    blurb: 'AI game makers whose own templates, tutorials or docs show shooters being built.',
    filter: (t) => has(t, 'game-maker') && tag(t, 'genre-shooter'),
  },
  {
    slug: 'ai-horror-game-makers', features: 'game-maker', title: 'Best AI Tools to Make a Horror Game', question: 'Can AI make a horror game?',
    query: 'make a horror game with AI', group: 'maker',
    blurb: 'AI game makers whose own templates, tutorials or docs show horror games being built.',
    filter: (t) => has(t, 'game-maker') && tag(t, 'genre-horror'),
  },
  {
    slug: 'ai-for-roblox', title: 'Best AI Tools for Roblox', question: 'What is the best AI tool for Roblox?',
    query: 'AI for Roblox Studio', group: 'mixed',
    blurb: 'AI assistants and generators that work with Roblox Studio.',
    filter: (t) => engine(t, 'roblox') || tag(t, 'roblox'),
  },
  {
    slug: 'ai-for-blender', title: 'Best AI Tools for Blender', question: 'What is the best AI tool for Blender?',
    query: 'AI for Blender', group: 'mixed',
    blurb: 'AI add-ons, MCP servers and generators that work inside Blender or export straight into it.',
    filter: (t) => engine(t, 'blender') || tag(t, 'blender'),
  },
  {
    slug: 'mcp-servers-for-game-dev', title: 'Best MCP Servers for Game Development', question: 'What is the best MCP server for game development?',
    query: 'MCP server for Unity, Godot, Unreal or Blender', group: 'mixed',
    blurb: 'Model Context Protocol servers that let Claude, Cursor and other AI agents drive a game engine or Blender.',
    filter: (t) => tag(t, 'mcp'),
  },
  {
    slug: 'open-source-ai-game-dev-tools', title: 'Best Open-Source AI Game Development Tools', question: 'What are the best open-source AI tools for game development?',
    query: 'open source AI game development tools', group: 'mixed',
    blurb: 'Open-source and open-weight tools you can inspect, self-host and modify.',
    filter: (t) => t.data.license.open_source || tag(t, 'open-source'),
  },
  {
    slug: 'free-ai-game-dev-tools', title: 'Best Free AI Game Development Tools', question: 'What are the best free AI tools for game development?',
    query: 'free AI tools for game development', group: 'mixed',
    blurb: 'Every tool with a genuinely free tier or open-source license, across all categories.',
    filter: (t) => t.data.pricing.free_tier === 'yes',
  },
  // Job-to-be-done lists (added 2026-12-17): narrower "best X for Y" questions people ask search and AI assistants.
  {
    slug: 'ai-sprite-sheet-generators', features: 'art-2d', title: 'Best AI Sprite Sheet Generators', question: 'What is the best AI sprite sheet generator?',
    query: 'AI sprite sheet generator', group: 'art',
    blurb: 'Tools that output animated sprite sheets (walk cycles, attacks, idles) you can drop into a game engine.',
    filter: (t) => has(t, 'art-2d') && feat(t, 'sprite_sheets'),
    faqs: (r) => [
      {
        q: 'Which AI sprite sheet generators also make 4- or 8-direction characters?',
        a: whoHas(r, (t) => feat(t, 'multi_direction'), (n) => `${n} can turn a character into 4- or 8-direction views, which top-down and isometric games need.`, 'None of these tools has confirmed 4- or 8-direction views yet.'),
      },
      {
        q: 'Which ones keep a character consistent across frames?',
        a: whoHas(r, (t) => feat(t, 'consistent_characters'), (n) => `${n} are confirmed to keep the same character across separate images, which matters for full animation sets.`, 'None has confirmed character consistency yet.'),
      },
      {
        q: 'Can I generate pixel art sprite sheets with AI?',
        a: whoHas(r, (t) => feat(t, 'pixel_art'), (n) => `Yes. ${n} make pixel art sprite sheets. Check that the export is a true grid at your target size (16, 32 or 64 px) before you import it.`, 'Not with these tools yet; see our pixel art list.'),
      },
    ],
  },
  {
    slug: 'ai-tileset-generators', features: 'art-2d', title: 'Best AI Tileset Generators', question: 'What is the best AI tileset generator?',
    query: 'AI tileset generator', group: 'art',
    blurb: 'Tools that generate tiles and tilesets for 2D levels: terrain, dungeons, platforms and top-down maps.',
    filter: (t) => has(t, 'art-2d') && feat(t, 'tilesets'),
    faqs: (r) => [
      {
        q: 'Can AI make a seamless tileset for a 2D game?',
        a: `Yes. ${nameList(r)} generate tilesets. Results still need a check in your engine's tilemap editor for seams and matching edges, especially for auto-tiling rules.`,
      },
      {
        q: 'Which AI tileset generators make pixel art?',
        a: whoHas(r, (t) => feat(t, 'pixel_art'), (n) => `${n} generate pixel art, so tiles can match pixel-art sprites.`, 'None has confirmed pixel-art tilesets yet.'),
      },
    ],
  },
  {
    slug: 'ai-consistent-character-generators', features: 'art-2d', title: 'Best AI Consistent Character Generators for Games', question: 'Which AI keeps a game character consistent across images?',
    query: 'AI consistent character generator for games', group: 'art',
    blurb: 'Image tools that keep the same character (face, outfit, colors) across poses, angles and scenes.',
    filter: (t) => has(t, 'art-2d') && feat(t, 'consistent_characters'),
    faqs: (r) => [
      {
        q: 'How do AI tools keep a character consistent?',
        a: 'Most use a reference image or a model trained on your own art. Tools that let you train on your style give the most control; reference-image tools are faster to start.',
      },
      {
        q: 'Which ones let me train on my own art style?',
        a: whoHas(r, (t) => feat(t, 'custom_training'), (n) => `${n} let you train or fine-tune on your own images.`, 'None of these tools has confirmed custom style training yet.'),
      },
    ],
  },
  {
    slug: 'ai-image-to-3d-generators', features: 'art-3d', title: 'Best AI Image-to-3D Generators for Games', question: 'What is the best AI image-to-3D model generator for games?',
    query: 'image to 3D model AI for games', group: 'art',
    blurb: 'Turn concept art or a photo into a 3D model, judged on game-ready exports, topology and rigging.',
    filter: (t) => has(t, 'art-3d') && feat(t, 'image_to_3d'),
    faqs: (r) => [
      {
        q: 'Which image-to-3D tools also auto-rig the model?',
        a: whoHas(r, (t) => feat(t, 'auto_rigging'), (n) => `${n} can add a skeleton so the model is ready to animate.`, 'None of these tools has confirmed auto-rigging yet.'),
      },
      {
        q: 'Which ones make low-poly or retopologized models for games?',
        a: whoHas(r, (t) => feat(t, 'low_poly'), (n) => `${n} offer low-poly output or retopology, which keeps models light enough for real-time games.`, 'None has confirmed low-poly output yet.'),
      },
      {
        q: 'Are there free image-to-3D generators?',
        a: whoHas(r, (t) => t.data.pricing.free_tier === 'yes', (n) => `${n} have a genuinely free tier or open weights.`, 'None of these has a fully free tier; most offer trial credits.'),
      },
    ],
  },
  {
    slug: 'ai-auto-rigging-tools', features: 'art-3d', title: 'Best AI Auto-Rigging Tools for Game Characters', question: 'What is the best AI auto-rigging tool?',
    query: 'AI auto rigging for game characters', group: 'art',
    blurb: '3D generators that add a skeleton to your character automatically, so it is ready for animation.',
    filter: (t) => has(t, 'art-3d') && feat(t, 'auto_rigging'),
    faqs: (r) => [
      {
        q: 'Is there a free alternative to Mixamo for auto-rigging?',
        a: whoHas(r, (t) => t.data.pricing.free_tier === 'yes', (n) => `${n} auto-rig on a free tier or as open source.`, 'Every tool here needs a paid plan or credits for rigging.'),
      },
      {
        q: 'Which auto-rigging tools export FBX for Unity or Unreal?',
        a: whoHas(r, (t) => t.data.exports.includes('fbx'), (n) => `${n} export FBX, which imports with the skeleton into Unity and Unreal.`, 'None has confirmed FBX export yet.'),
      },
    ],
  },
  {
    slug: 'ai-motion-capture-from-video', features: 'animation', title: 'Best AI Motion Capture from Video (No Suit Needed)', question: 'What is the best AI motion capture from video?',
    query: 'AI motion capture from video', group: 'art',
    blurb: 'Record yourself with a phone or webcam and get game-ready animation, no mocap suit required.',
    filter: (t) => has(t, 'animation') && feat(t, 'video_mocap'),
    faqs: (r) => [
      {
        q: 'Can I do motion capture with just a phone?',
        a: `Yes. ${nameList(r)} turn ordinary video into animation data. Good lighting, a full-body shot and a plain background give the cleanest results.`,
      },
      {
        q: 'Which tools capture hands or faces too?',
        a: whoHas(r, (t) => feat(t, 'hands_face'), (n) => `${n} track hands or faces, not just the body.`, 'None of these has confirmed hand or face tracking yet.'),
      },
      {
        q: 'Which can capture more than one person?',
        a: whoHas(r, (t) => feat(t, 'multi_person'), (n) => `${n} can capture several people in one video.`, 'None has confirmed multi-person capture yet.'),
      },
    ],
  },
  {
    slug: 'ai-game-dev-tools-for-beginners', title: 'Best AI Game Dev Tools for Beginners', question: 'What AI tools should a beginner use to make games?',
    query: 'AI game development tools for beginners', group: 'mixed',
    blurb: 'Every tool rated beginner-friendly: no coding or technical setup needed, across game makers, art, audio and animation.',
    filter: (t) => t.data.skill_level === 'beginner',
    faqs: (r) => {
      const makers = pick(r, (t) => has(t, 'game-maker'));
      const art = pick(r, (t) => has(t, 'art-2d') || has(t, 'art-3d'));
      return [
        makers.length > 0 && { q: 'What is the easiest way for a beginner to make a game with AI?', a: `Start with an AI game maker such as ${nameList(makers, 3)}. You describe the game, play it and refine it with the AI, with no code.` },
        art.length > 0 && { q: 'Which beginner tools make game art?', a: `${nameList(art)} are the top-ranked beginner-friendly art tools.` },
        { q: 'Do I need to know how to code?', a: 'No. Every tool on this list works without code. If you later want more control, our coding tools list covers AI that writes game code with you.' },
      ];
    },
  },
  {
    slug: 'ai-game-assets-for-commercial-use', title: 'Best AI Game Asset Generators You Can Use Commercially', question: 'Which AI game asset generators allow commercial use?',
    query: 'AI game assets commercial use', group: 'mixed',
    blurb: 'Art, 3D and texture tools whose terms allow commercial use on every plan, including free ones.',
    filter: (t) => (has(t, 'art-2d') || has(t, 'art-3d') || has(t, 'texture')) && t.data.license.commercial_use === 'yes',
    faqs: (r) => [
      {
        q: 'Can I sell a game made with free AI art?',
        a: whoHas(r, (t) => t.data.pricing.free_tier === 'yes', (n) => `With ${n}, yes: their terms allow commercial use on the free tier too. Many other tools only grant it on paid plans.`, 'The tools here allow commercial use, but none has a fully free tier.'),
      },
      {
        q: 'Can I copyright AI-generated game art?',
        a: 'In the US, art generated from prompts alone is not protected by copyright, even if the tool lets you sell it. Your own edits and how you combine assets can be. See our guide on who owns AI game assets.',
      },
    ],
  },
  {
    slug: 'ai-agents-that-playtest-games', features: 'code', title: 'Best AI Coding Agents That Run and Playtest Your Game', question: 'Which AI coding agents can run and test a game?',
    query: 'AI agent that playtests your game', group: 'code',
    blurb: 'Coding agents and engine assistants that can launch the game, read errors and check their own changes.',
    filter: (t) => has(t, 'code') && feat(t, 'runs_game'),
    faqs: (r) => [
      {
        q: 'Which of these work inside the game engine?',
        a: whoHas(r, (t) => feat(t, 'engine_integration'), (n) => `${n} work inside the engine itself, not just in a code editor.`, 'None of these has confirmed in-engine integration yet.'),
      },
      {
        q: 'Which ones also edit scenes and assets, not just code?',
        a: whoHas(r, (t) => feat(t, 'scene_editing'), (n) => `${n} can change scenes, prefabs or assets directly.`, 'None has confirmed scene editing yet.'),
      },
      {
        q: 'Which support MCP?',
        a: whoHas(r, (t) => feat(t, 'mcp'), (n) => `${n} support the Model Context Protocol, so you can connect them to Claude, Cursor or other agents.`, 'None has confirmed MCP support yet.'),
      },
    ],
  },
  {
    slug: 'cheap-ai-game-dev-tools', title: 'Best Cheap AI Game Dev Tools (Paid Plans from $10 or Less)', question: 'What are the cheapest paid AI tools for game development?',
    query: 'cheap AI tools for game development', group: 'mixed',
    blurb: 'Tools whose cheapest paid plan costs $10 or less, across game makers, art, code and audio.',
    filter: (t) => (price(t) ?? 0) > 0 && (price(t) ?? 0) <= 10,
    faqs: (r) => {
      const cheapest = [...r].sort((a, b) => (price(a.tool) ?? 0) - (price(b.tool) ?? 0)).slice(0, 3);
      return [
        { q: 'What is the cheapest paid AI game dev tool?', a: `Among the tools we track, the lowest starting prices are ${cheapest.map((s) => `${s.tool.data.name} ($${price(s.tool)})`).join(', ')}. Check each tool page for what the plan includes and whether it is monthly or one-time.` },
        { q: 'Are there free options too?', a: 'Yes. Our free AI game dev tools list covers every tool with a genuinely free tier or open-source license.' },
      ];
    },
  },
  {
    slug: 'ai-music-loops-for-games', features: 'music', title: 'Best AI Tools for Seamless Game Music Loops', question: 'Which AI music generator makes seamless loops for games?',
    query: 'AI music loops for games', group: 'audio',
    blurb: 'Music generators that make tracks that loop cleanly for menus, levels and background music.',
    filter: (t) => has(t, 'music') && feat(t, 'loops'),
    faqs: (r) => [
      {
        q: 'Which AI music tools export separate stems?',
        a: whoHas(r, (t) => feat(t, 'stems'), (n) => `${n} export separate stems, so you can layer or mute instruments for adaptive music.`, 'None of these has confirmed stem export yet.'),
      },
      {
        q: 'Can I use AI music in a commercial game?',
        a: whoHas(r, (t) => t.data.license.commercial_use === 'yes', (n) => `${n} allow commercial use on every plan. Others need a paid plan, so check each tool page.`, 'Most need a paid plan for commercial use, so check each tool page.'),
      },
    ],
  },
  {
    slug: 'ai-coding-tools-with-local-models', features: 'code', title: 'Best AI Coding Tools for Game Dev That Run Local Models', question: 'Which AI coding tools for game development can use local models?',
    query: 'local AI model coding assistant for game development', group: 'code',
    blurb: 'Coding assistants and engine agents that can run on local or offline models, so your code stays on your machine.',
    filter: (t) => has(t, 'code') && feat(t, 'local_models'),
    faqs: (r) => [
      {
        q: 'Why use a local model for game code?',
        a: 'Your project never leaves your machine, you can work offline and there are no per-token costs. Local models are usually weaker than the best cloud models, so many people switch between the two.',
      },
      {
        q: 'Which of these are free?',
        a: whoHas(r, (t) => t.data.pricing.free_tier === 'yes', (n) => `${n} have a free tier or are open source.`, 'None of these is fully free.'),
      },
    ],
  },
];

export const MIN_LIST_SIZE = 3;

/** Every FAQ shown on a list page (and in its JSON-LD and .md copy). */
export function listFaqs(def: ListDef, ranked: Scored[]): Faq[] {
  const [first, second, third] = ranked;
  const names = (xs: Scored[], n = 3) => xs.slice(0, n).map((s) => s.tool.data.name).join(', ');
  const freeOnes = freeOf(ranked);
  const commercialOnes = ranked.filter((s) => s.tool.data.license.commercial_use === 'yes');
  const beginnerOnes = ranked.filter((s) => s.tool.data.skill_level === 'beginner');
  const faqs: (Faq | false)[] = [
    {
      q: def.question,
      a: `On our facts-based score, ${first.tool.data.name} ranks first (${first.score}/100), followed by ${second.tool.data.name}${third ? ` and ${third.tool.data.name}` : ''}. ${first.tool.data.name} is best for: ${first.tool.data.best_for}`,
    },
    ...(def.faqs?.(ranked) ?? []),
    freeOnes.length > 0 && {
      q: `Which of these tools are free?`,
      a: `${freeOnes.length} of the ${ranked.length} tools on this list have a free tier, including ${names(freeOnes)}. Free tiers often limit exports or commercial use, so check the license row on each tool page.`,
    },
    {
      q: `Can I sell games made with these tools?`,
      a:
        commercialOnes.length > 0
          ? `We've verified that ${names(commercialOnes)} allow commercial use outright. Others allow it only on paid plans or don't say. Each tool page shows the details.`
          : `None of these tools clearly allows commercial use on every plan. Several allow it on paid plans, so check each tool page before shipping.`,
    },
    beginnerOnes.length > 0 && def.slug !== 'ai-game-dev-tools-for-beginners' && {
      q: `Which tools work for complete beginners?`,
      a: `${names(beginnerOnes)} need no coding or technical setup.`,
    },
    {
      q: 'How are these tools ranked?',
      a: `Every tool is scored the same way, on accessibility, output and integrations, commercial rights, value and maturity. Hands-on test results are added as tests are published. Affiliate links and sponsorships never change a score.`,
    },
  ];
  // Keep the first answer of each question, so a list's own FAQ can override a generic one.
  const seen = new Set<string>();
  return faqs.filter((f): f is Faq => !!f && !seen.has(f.q) && !!seen.add(f.q));
}

export async function activeTools() {
  return (await getCollection('tools')).sort((a, b) => a.data.name.localeCompare(b.data.name));
}

export async function rankedList(def: ListDef): Promise<Scored[]> {
  const tools = await activeTools();
  const matching = tools.filter(def.filter);
  if (def.group === 'mixed') {
    return matching
      .filter((t) => t.data.status !== 'discontinued')
      .map((t) => scoreTool(t))
      .sort((a, b) => b.score - a.score || a.tool.data.name.localeCompare(b.tool.data.name));
  }
  return rank(matching, def.group, def.features);
}

let listsCache: Promise<{ def: ListDef; ranked: Scored[] }[]> | undefined;
export function publishedLists() {
  return (listsCache ??= computeLists());
}

async function computeLists() {
  const out: { def: ListDef; ranked: Scored[] }[] = [];
  for (const def of LISTS) {
    const ranked = await rankedList(def);
    if (ranked.length >= MIN_LIST_SIZE) out.push({ def, ranked });
  }
  return out;
}

/** Curated comparison pairs: every pair among the top 5 of each published list. */
let pairsCache: ReturnType<typeof computePairs> | undefined;
export function comparisonPairs() {
  return (pairsCache ??= computePairs());
}

async function computePairs() {
  const pairs = new Map<string, { a: Tool; b: Tool; group: Group; list: ListDef }>();
  for (const { def, ranked } of await publishedLists()) {
    if (def.group === 'mixed') continue;
    const top = ranked.slice(0, 5).map((s) => s.tool);
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++) {
        const [a, b] = [top[i], top[j]].sort((x, y) => x.id.localeCompare(y.id));
        const slug = `${a.id}-vs-${b.id}`;
        if (!pairs.has(slug)) pairs.set(slug, { a, b, group: def.group as Group, list: def });
      }
    }
  }
  return pairs;
}

export async function alternativesFor(tool: Tool, n = 6): Promise<Scored[]> {
  const group = groupOf(tool);
  const primary = tool.data.categories[0];
  const tools = await activeTools();
  return rank(
    tools.filter((t) => t.id !== tool.id && (t.data.categories as string[]).includes(primary)),
    group,
  ).slice(0, n);
}

let altCache: Promise<Set<string>> | undefined;
/** Slugs whose /alternatives page is published (needs at least 3 real alternatives). */
export function toolsWithAlternatives() {
  return (altCache ??= (async () => {
    const out = new Set<string>();
    for (const t of await activeTools()) if ((await alternativesFor(t, 3)).length >= 3) out.add(t.id);
    return out;
  })());
}

export async function listsContaining(tool: Tool) {
  return (await publishedLists()).filter(({ ranked }) => ranked.some((s) => s.tool.id === tool.id));
}
