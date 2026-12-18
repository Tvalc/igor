// Brand and domain identity. The logo, titles, llms.txt and disclosures all read from here.
export const SITE = {
  name: 'Make AI Games',
  brand: { lead: 'Make AI', accent: 'Games' },
  tagline: 'Every AI game dev tool, ranked on a public rubric',
  description:
    'How to make games with AI: transparent, fact-checked rankings and comparisons of AI game makers, AI sprite and 3D generators, AI coding tools for Unity and Godot, and AI voice, music and NPC tools.',
  owner: 'the Makko AI team',
  ownerProduct: 'makko-ai',
  year: 2026,
  // Where vendors and readers send corrections.
  contact: 'support@makko.ai',
};

// The badge design served at /badges/<tool>.svg and shown in embed codes: 'plaque', 'seal' or 'light'.
// All three are also served at /badges/<style>/<tool>.svg.
export const BADGE_STYLE: 'plaque' | 'seal' | 'light' = 'plaque';

// PostHog visitor analytics. The project key is public by design (it ships in every page).
// Leave it empty and no analytics script is added.
export const ANALYTICS = {
  posthogKey: 'phc_sgvPA98rpFYmTj7TK6fTXnowRKwK7J7i7n4HMhFhM7Un',
  posthogHost: 'https://us.i.posthog.com',
};

// The named editor on reviews, rankings and guides (Person in JSON-LD, byline on pages).
export const EDITOR = {
  name: 'Tony Valcarcel',
  role: 'Co-Founder, Makko.ai',
  bio: 'Technologist, father and goofball. Runs the data, scoring and tests behind this site.',
  url: '/about#editor',
};

export const NAV = [
  { href: '/best/', label: 'Best lists' },
  { href: '/tools/', label: 'All tools' },
  { href: '/compare/', label: 'Compare' },
  { href: '/games/', label: 'Games' },
  { href: '/guides/how-to-make-a-game-with-ai', label: 'Guides' },
  { href: '/articles/', label: 'Articles' },
  { href: '/methodology', label: 'How we rank' },
];

// Directory-style pages, served as /x/index.html. Their canonical URLs end with a slash.
export const SECTION_INDEXES = ['/', '/best/', '/tools/', '/compare/', '/tests/', '/new-ai-game-tools/', '/articles/', '/games/'];

// Guide pages under /guides/, for the sitemap.
export const GUIDES = [
  'how-to-make-a-game-with-ai', 'make-2d-games-with-ai', 'make-game-art-with-ai',
  'publish-ai-game-on-steam', 'who-owns-ai-game-assets', 'ai-game-dev-tool-pricing',
];
