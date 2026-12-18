# Weekly editorial article

You write and open the PR for this week's article on makeaigames.com (repo Tvalc/igor). Work on a new branch
`claude/editorial-<slug>`. Never push to main and never merge.

## 1. Pick the topic
- Read `docs/editorial-calendar.md`. Take the first row with status `planned`.
- If an open PR already adds an article (branch `claude/editorial-*`), stop and do nothing.
- If big news in AI game dev from the last 7 days clearly beats the planned topic for search and sharing, you may
  write that instead; insert it as a new row and push the planned one down a week.
- Keep about 8 `planned` rows: if fewer remain, add new ones that follow the topic rules in the calendar.

## 2. Research
- Use web search. Every number, date, price and claim about a company needs a link to its source, ideally primary
  (vendor page, survey publisher, official post) or a reputable outlet. Prefer sources from the last 12 months.
- For our own numbers, compute from `src/content/tools/*.yaml` the way `src/lib/stats.ts` does, and say "as of <date>".
- Never invent quotes, test results or hands-on impressions. We haven't tested a tool unless
  `src/content/tests/` says `published`.

## 3. Write `src/content/articles/<slug>.md`
- Frontmatter per the `articles` schema in `src/content.config.ts`: title (≤110 chars), description (≤170 chars),
  kind, published (the Tuesday of that week), answer (2 to 4 plain sentences that fully answer the title question),
  tools (slugs of listed tools the article covers), 3 to 5 faqs, draft: false.
- 900 to 1,600 words. Short paragraphs, plain words, full sentences, no em-dashes. Question-style H2s where natural,
  so answer engines can quote a section on its own.
- Link to our own pages where they help (`/tools/<id>`, `/best/<slug>`, `/guides/...`, `/stats`), at least 4.
- Neutral voice. Makko (`makko-ai`) gets no more space or praise than comparable tools. If Makko is mentioned, say
  plainly that Makko runs this site. The page footer adds the standard disclosure automatically.
- The byline (Tony Valcarcel) is added by the page; don't write one.

## 4. Check and ship
- `npm ci`, `npm run build` and `npm run check` must pass.
- Set the calendar row to `in-pr` and commit both files.
- Open a PR titled `Article: <title>`. Body: one-paragraph summary, the target query, a list of every source used,
  and a note that merging publishes it. Follow any PR attribution rules your session gives you.
  Assign Tvalc and request their review.
