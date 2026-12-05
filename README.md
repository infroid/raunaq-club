# Raunak Club website

Static site for Raunak Club, a daily morning activity club for people over 50, run inside housing societies. Pilot: Santur Aspira, Palam Vihar, Gurugram.

| Page | Audience |
| --- | --- |
| `index.html` | Members and their families (short home page) |
| `safety.html` | How every fitness level is looked after, what to bring |
| `pricing.html` | Fees, offers and the family section |
| `join.html` | Book a free trial week (WhatsApp hand-over form) |
| `assessment.html` | The fitness check: questions and tests that suggest a level |
| `calendar.html` | The daily plan: free trial week and January, every part of the morning at your level |
| `activities.html` | The activity library: every contest, warm-up and cool-down at three levels, with filters |
| `franchise.html` | People who want to run a club in their society |
| `business-model.html` | Business model analysis with draft-vs-market costs (set to `noindex`) |

No build step and no backend. Open `index.html`, or serve the folder:

    python3 -m http.server 8000

## Host on GitHub Pages

1. Push this folder to the repository's `main` branch.
2. In the repository: **Settings > Pages > Build and deployment > Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
3. The site appears at `https://infroid.github.io/<repo-name>/` within a minute or two. All links are relative, so it works there and on a custom domain without changes.

Pages on a private repository needs a paid GitHub plan. On the free plan, make the repository public.

### Custom domain (raunaq-club.infroid.in)

1. At the DNS provider for the chosen domain, add a record: type `CNAME`, name `raunaq-club`, value `infroid.github.io`.
2. In **Settings > Pages > Custom domain**, enter `raunaq-club.infroid.in` and save. The `CNAME` file in the repository already holds this domain.
3. When the DNS check passes, tick **Enforce HTTPS**.

`.nojekyll` is included so GitHub serves the files as they are. `404.html` handles mistyped links.

## Shared header and footer

The navigation bar and footer live once, in `assets/layout.js`. Every page contains only `<site-header></site-header>` and `<site-footer></site-footer>`; edit the `NAV`, `CTA` and `FOOTER` lists in that file and all pages change together. The current page is highlighted automatically, and on phones the links fold into a Menu button.

Other shared pieces: all styles in `assets/site.css`, the WhatsApp hand-over form logic and the cost model in `assets/site.js`. `404.html` is deliberately standalone, because GitHub serves it at any path and relative asset links would break.

To add a page: copy the `<head>` of an existing page, add the two tags above around a `<main id="main">`, and add the page to `NAV` or `FOOTER`.

## Activities and the daily plan

Every activity has three versions, one per fitness level, so one batch can mix fitness levels:

| Level | Plain words | Who |
| --- | --- | --- |
| Active | Fully fit | Walks briskly unaided, stairs without the rail |
| Steady | Partly fit | Walks unaided but slower, needs hands or a rail at times |
| Gentle | Needs support | Stick or walker, recent fall or operation, told to go slow |

```
activities/
  contests/*.json    one file per team contest (file name = id)
  warmups/*.json     one file per warm-up
  cooldowns/*.json   one file per cool-down
  levels.json        the three levels, the self-check questions, the level rules
  tags.json          allowed focus tags and the three kinds of activity
  sources.json       evidence an activity can cite
  schema.json        the shape of an activity file (editors autocomplete from it)
  daily-five.json    the five strength and balance moves done every morning, with weekly stages
  gyan.json          the gyan talks: leader's points and one take-home action per topic
assets/plan.js       batches, weekly themes, variety rules and which activity runs on which morning
scripts/build.js     checks everything, writes assets/activities.js, the .ics files and the playbook sheets
playbook/            how to run the club: programme design, session runbook, the four checks,
                     trial-week operations, safety review, generated day sheets and physio pack
```

**Add an activity:** copy a similar file in the right folder, rename it (lower-case words with hyphens; that is its id), fill in all three levels, then run `node scripts/build.js`. It appears in the library straight away. To put it on a morning, use its id as `warm`, `game` or `cool` in a line of `days` in `assets/plan.js` and build again.

**Variety rules:** the build also refuses a plan where a contest returns within 10 mornings, a warm-up within 5, a cool-down within 3 or a brain game within 6, a gyan topic repeats, two leg-strength mornings fall back to back, or a January week has fewer than two strength and two balance contests. Limits live in `variety` in `assets/plan.js`; see `playbook/01-programme-design.md`.

**What the build checks:** every level is present with 2 to 6 steps and a dose, contests have rules and a picture, pictures exist in `assets/figures.js`, focus tags and sources are known, and every morning in the plan points to a real activity of the right kind. It stops with a list of problems if anything is wrong. GitHub runs `node scripts/build.js --check` on every push and pull request, so a forgotten build fails the check.

**Contest scoring with mixed levels:** each level has its own `score` line set so every level can earn the same points, and teams are drawn level by level.

Other plan edits: retime batches in `batches` at the top of `assets/plan.js`; plan the next month by adding lines to `days` and updating `phases` and `weeks`. `assets/figures.js` draws the exercise pictures as moving SVG figures (they loop like GIFs, stay sharp and weigh almost nothing); a version points to one with `art`. Matching GIF files for WhatsApp live in `assets/gif/`; after adding or changing a picture, regenerate them with `node scripts/make-gifs.js` (needs Playwright and Python with Pillow).

**Every step has its own moving picture.** Each level lists `show`, one picture key per step, in the same order as `steps`, with an optional short caption after a bar: `"swap|Change legs"`. The same goes for each Daily Five move (`show` per level), each brain game and the team draw and score break in `activities/morning.json`. Pick from the step scenes in `assets/figures.js` (chair positions, assistant, umpire, leader, team, counting, rest, stretches) or add one. `node scripts/make-gifs.js steps` then makes one step-by-step GIF per level in `assets/gif/steps/` (`<activity>-<level>.gif`, `daily-five-<level>.gif`, `brain-<game>.gif`, `morning-start.gif`, `morning-break.gif`); `node scripts/make-gifs.js steps chair-rise` remakes just one activity. The build fails if a step has no picture, a caption is over 25 characters, or a GIF is missing.

## Changing the numbers

Every cost, the list price, the batch size, the royalty rate and the collection rate live at the top of `assets/site.js` (`SITE` and `COST_LINES`). The franchise calculator and all tables on the business-model page are computed from them.

## Before going live

1. "Raunak Club" is a working name. Check trademark and domain availability.
2. Batch start times in `assets/plan.js` (8:30 and 10:30) are provisional.
3. Franchise terms and the royalty rate are proposals.
4. The site promises a physiotherapist who confirms each member's level, and a leader with two helpers. Have them in place before the trial week. By decision, the site makes no claims about medical staff, CPR or first-aid certification, or nearby hospitals.
5. Have a physiotherapist review the activities in `activities/` (all three levels) before the first session.
6. Add a privacy policy before collecting health information.

## Operations manual (internal)

`ops/` holds the step-by-step manual for running a club (intake, enrolment, daily run sheet, safety, finances, franchise). It is not linked from the site. Start with `ops/README.md`.
