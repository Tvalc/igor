# Make AI Games — makeaigames.com

Transparent, data-driven rankings of every AI game development tool: AI game makers, sprite and 3D
generators, coding assistants for Unity, Godot and Unreal, and voice, music and NPC AI. Built to rank in
Google and be cited by AI answer engines for searches like "make a game with AI", "make 2D games with AI"
and "make game art with AI".

Production domain: **makeaigames.com**. aigameranks.com, gamedevranks.com, aigamesatlas.com and
topgamedevs.com 301-redirect to it. See [docs/deploy.md](docs/deploy.md) for hosting and redirect setup.
Brand name, logo and owner disclosure all come from `src/site.ts`.

## How it works

- **Data:** one YAML file per tool in `src/content/tools/`, validated by Zod (`src/content.config.ts`).
  Unknown facts stay `unknown` and are listed under `needs_verification`.
- **Scores:** `src/lib/score.ts` computes a 0–100 score from the facts, using weights per category.
  `/methodology` renders the same weights, so the page can't drift from the code. Hands-on test scores
  are blended in only after a test is published in `src/content/tests/`.
- **Pages** (all generated from the data):
  - `/best/*`: ranked lists, defined in `src/lib/lists.ts` (a list publishes once it has 3 tools).
  - `/tools/*`: one review page per tool.
  - `/compare/a-vs-b`: every pair among the top 5 of each list.
  - `/alternatives/*`: alternatives for each tool.
  - `/guides/*`: pillar guides (make a game, 2D games, game art) plus Steam publishing, asset ownership and pricing.
  - `/stats` and `/data`: market numbers and the open CSV/JSON dataset, computed from the tool data.
  - `/articles/*` and `/articles.xml`: weekly editorial, one Markdown file each in `src/content/articles/`.
    The plan is `docs/editorial-calendar.md`; the weekly task follows `automation/editorial-prompt.md`.
  - `/changelog` and `/changelog.xml`: public log of data changes, from `src/data/changelog.yaml`.
  - `/badges/*.svg`: live ranking badges vendors can embed; `/editorial-policy` covers sources and corrections.
  - `/games/*`: a hand-picked arcade of games made with AI, one YAML file per approved game in `src/content/games/`.
    `/games/submit` sends a prefilled GitHub issue (template `submit-game.yml`) or an email to the corrections inbox.
    Adding the `game: approved` label to a submission issue runs `.github/workflows/approve-game.yml`, which writes the
    game file with `scripts/game-from-issue.mjs`, commits it to main, redeploys and closes the issue. Tool pages show the
    games made with each tool.
  - `/methodology`, `/disclosure`, `/about`. The named editor and corrections inbox are set in `src/site.ts`.
- **AI citation tracking:** `docs/ai-citations.md` has the monthly query list and log.
- **Built for answer engines:**
  - Every page opens with a direct answer box.
  - JSON-LD structured data (SoftwareApplication + Review, ItemList, FAQPage, BreadcrumbList).
  - A `.md` copy of every tool and list page.
  - `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, and a `robots.txt` that allows all crawlers.
- **Disclosure:** the site is run by the Makko AI team. Makko is flagged everywhere it appears and scored
  by the same rules. Affiliate links use `rel="sponsored"`.

## Commands

```bash
npm install
npm run dev        # local dev server
npm run build      # static site in dist/
npm run check      # astro type check
npm run validate   # cross-file data checks
npm run stale      # verification queue (tools with old or pending facts)
```

## Automation

- `.github/workflows/ci.yml` runs data validation, the type check and the build on every PR.
- `.github/workflows/refresh-data.yml` runs a Claude agent weekly with `automation/refresh-prompt.md`.
  The agent re-verifies facts against primary sources, adds new tools, and opens a PR with a sourced
  change table. Add an `ANTHROPIC_API_KEY` repository secret to enable it.

## Deploying

The output in `dist/` is fully static and deploys to GitHub Pages via `.github/workflows/deploy.yml`. Step-by-step setup, including the
redirect domains, is in [docs/deploy.md](docs/deploy.md).
