---
name: Remote Jobs
description: A bright, calm directory of remote-friendly tech companies, built phone-first.
colors:
  violet: "oklch(0.53 0.23 292)"
  violet-night: "oklch(0.74 0.16 292)"
  lavender-wash: "oklch(0.955 0.025 292)"
  lavender-ink: "oklch(0.38 0.15 292)"
  sunrise: "oklch(0.82 0.16 80)"
  hiring-wash: "oklch(0.95 0.08 90)"
  hiring-ink: "oklch(0.42 0.1 70)"
  paper: "oklch(1 0 0)"
  mist: "oklch(0.97 0.008 292)"
  ink: "oklch(0.2 0.03 292)"
  slate-ink: "oklch(0.47 0.03 292)"
  hairline: "oklch(0.91 0.012 292)"
  night: "oklch(0.155 0 0)"
  region-worldwide: "oklch(0.95 0.04 195)"
  region-americas: "oklch(0.95 0.035 35)"
  region-europe: "oklch(0.95 0.035 255)"
  region-americas-europe: "oklch(0.95 0.035 340)"
  region-asia-pacific: "oklch(0.95 0.045 150)"
typography:
  headline:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1
rounded:
  sm: "0.525rem"
  md: "0.7rem"
  lg: "0.875rem"
  xl: "1.225rem"
  2xl: "1.575rem"
  full: "9999px"
spacing:
  gutter: "16px"
  gutter-wide: "24px"
  row: "16px"
  section: "36px"
components:
  button-primary:
    backgroundColor: "{colors.violet}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 20px"
  button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 20px"
  chip-filter:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "36px"
    padding: "0 14px"
  chip-filter-selected:
    backgroundColor: "{colors.violet}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    height: "36px"
    padding: "0 14px"
  badge-hiring:
    backgroundColor: "{colors.hiring-wash}"
    textColor: "{colors.hiring-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "24px"
    padding: "0 10px"
  input-search:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "48px"
    padding: "0 48px"
  list-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "16px"
  tab-active-indicator:
    backgroundColor: "{colors.lavender-wash}"
    textColor: "{colors.lavender-ink}"
    rounded: "{rounded.full}"
    width: "56px"
    height: "32px"
---

# Design System: Remote Jobs

## Overview

**Creative North Star: "First Light"**

The logo is the word “remotejobs” with a striped sun as its “o”, and the whole interface takes its cue from that: morning light on a clean page. Job hunting is tiring, so the surface stays quiet and bright (pure white by day, true near-black at night) and lets one confident violet and a warm sunrise yellow do the encouraging. Colour is spent on meaning: what you selected, who's hiring, where a company hires. Nothing is decorative.

It's a tool first. Density is comfortable rather than packed; every list row answers "is this company for me?" in one glance (name, where they hire, policy, stack, hiring), and everything else is one tap away. On phones it behaves like a native app: pinned search, a bottom tab bar, bottom sheets for filters, an action bar on detail screens, and state that survives going back.

It is not a cluttered job board, a gradient-blob SaaS template, a gamified toy, or cold enterprise software (see PRODUCT.md).

**Key Characteristics:**
- Restrained surfaces, vibrant meaning: violet for action and selection, sunrise for hiring, six soft region tints.
- One typeface, Figtree, at a fixed rem scale.
- Pills everywhere you tap (buttons, chips, search), soft 0.875rem corners on containers.
- Flat: depth comes from hairlines and tonal washes, not shadows.
- Phone-first ergonomics: 44px touch targets on coarse pointers, safe-area padding, thumb-reachable actions.

## Colors

A white or near-black canvas carrying one saturated violet, one warm sunrise accent, and a small family of soft region tints. Every text pair below is at least 4.5:1 in both themes.

### Primary
- **Violet** (oklch(0.53 0.23 292), dark theme oklch(0.74 0.16 292)): primary buttons, selected filter chips, links, focus rings, the saved bookmark, active-tab text. Never a background for large areas.
- **Lavender Wash / Lavender Ink** (oklch(0.955 0.025 292) / oklch(0.38 0.15 292)): the quiet form of violet. Active tab and desktop-nav pills, active-filter pills, "New" badge, initials avatars.

### Secondary
- **Sunrise** (oklch(0.82 0.16 80)): the dot in the hiring badge and the sun in the logo. Small doses only.
- **Hiring Wash / Hiring Ink** (oklch(0.95 0.08 90) / oklch(0.42 0.1 70)): the "Hiring · N remote roles" badge, the offline notice, the empty-roles icon. It always means "opportunity" or "heads up", never decoration.

### Tertiary: region tints
Six soft washes with strong same-hue text, always paired with a label and a globe icon: Worldwide (teal, hue 195), Americas (coral, 35), Europe (blue, 255), Americas & Europe (magenta, 340), Asia Pacific (green, 150), Other (neutral violet-grey). Foreground values sit at L≈0.43–0.47 in light mode and L≈0.86 in dark mode.

### Neutral
- **Paper** (oklch(1 0 0)): page and card background, light theme.
- **Night** (oklch(0.155 0 0)): page background, dark theme; cards lift to oklch(0.2 0 0).
- **Mist** (oklch(0.97 0.008 292)): search field fill, row hover, secondary surfaces.
- **Ink** (oklch(0.2 0.03 292)): body text and headings.
- **Slate Ink** (oklch(0.47 0.03 292)): secondary text (meta lines, hints, counts). 6.9:1 on paper.
- **Hairline** (oklch(0.91 0.012 292)): borders and row dividers; in dark mode, white at 10%.

### Named Rules
**The Colour Means Something Rule.** Violet marks action or selection, sunrise marks hiring, region tints mark geography. If a colour isn't saying one of those things, it's grey.

**The Label Always Rule.** A colour never carries meaning alone: region chips say the region, selected chips show a check mark, hiring badges say "Hiring".

## Typography

**Display Font:** none (no display face)
**Body Font:** Figtree (with ui-sans-serif, system-ui)

**Character:** Figtree is a friendly geometric sans with open, round forms. Warm without being cute, so one family carries headings, labels, data and prose.

### Hierarchy
- **Headline** (700, 1.5rem on phones and 1.875rem from 640px, tracking -0.025em): page titles ("Find your next remote team", company names).
- **Display** (800, fluid 2.6rem→5.25rem, tracking -0.04em, line-height 1): the home page only. The hero headline, which may carry two or three real company logos inline at letter height; section headings on the home page use the same weight at 1.875rem→2.75rem.
- **Title** (700, 1.125rem, tracking -0.025em): section headings on company and About pages.
- **Row title** (600, 1rem, line-height 1.5): company names in lists, role titles.
- **Body** (400, 1rem, line-height 1.6–1.75): profile prose, capped at 36rem (about 75 characters in Figtree).
- **Body small** (400–500, 0.875rem): meta lines, blurbs in rows, hints, counts.
- **Label** (500–600, 0.75rem): chips and badges. Sentence case, no tracking.

### Named Rules
**The Measured Line Rule.** Prose never runs wider than 36rem. Use rem for measure, not `ch`: Figtree's zero is wide, so 65ch fits about 90 characters.

**The Calm Wrap Rule.** Headings use `text-wrap: balance`; paragraphs, list items and definitions use `text-wrap: pretty`.

## Layout

Phone-first, single column, with 16px gutters (24px from 640px). The Explore page becomes a two-column layout at 1024px: a sticky 15.5rem filter sidebar beside a results column, inside a 72rem container. Company profiles stay a single 48rem reading column at every width; About and Saved use 42rem and 48rem.

On phones the app shell is fixed chrome around a scrolling list: a 56px top bar (plus the safe-area inset), the search and quick-filter row pinned under it, and a 64px bottom tab bar (plus the safe-area inset). Company pages swap the tab bar for an action bar of the same height. Lists run edge to edge on phones and sit inside a rounded, bordered container from 1024px.

The spacing rhythm is Tailwind's 4px grid: 16px row padding, 8–12px between related items, 28px between filter groups, 36px between profile sections.

## Elevation & Depth

Flat. There are no resting shadows: depth comes from hairline borders, tonal washes (mist, lavender), and the sticky chrome's bottom border. The only floating surfaces are the bottom sheets, dropdown menus and toasts, which use the shadcn defaults and an overlay.

### Named Rules
**The No-Glass Rule.** No blur or translucency on chrome. The top bar, pinned search and tab bar are solid background colour with a hairline.

## Shapes

Two shapes, used consistently. Anything you tap is a pill (fully rounded): buttons, filter chips, search field, badges, active-tab indicator. Anything that contains is a soft rounded rectangle: lists and cards at 1.575rem (`rounded-2xl`), logos at 0.7–1.225rem. Dashed borders mark "nothing here yet" panels (empty results, empty saved, notices). The logo is the wordmark “remotejobs” in one ink colour (Figtree 800, tracking −0.04em) with the striped sun as its “o”; it never changes colour except to flip ink for dark mode. The app icon is that sun alone on a 512-unit ink square (radius 116), centred inside the maskable safe zone. Both come from `lib/brand-mark.ts`; `npm run icons` regenerates the icon files.

## Components

### Buttons
- **Shape:** pill, 44px tall with 20px side padding for primary actions.
- **Primary:** violet fill, white text.
- **Outline:** paper fill, hairline border, ink text; hover fills with mist.
- **Ghost:** no fill, slate-ink text, mist on hover. Used for sort, back and clear actions.
- **Focus:** a 2px violet outline offset by 2px, via `:focus-visible`.

### Chips
- **Filter chips:** pill, 36px tall (44px on touch screens), hairline outline. Selected chips fill violet with white text and a check icon.
- **Region chips:** 24px pill in the region's wash with same-hue ink, a globe icon and the label.
- **Tags** (size, stack): 24px pill with a hairline outline and slate-ink text.
- **Hiring badge:** hiring wash with hiring ink and a small sunrise dot. Reads "Hiring · N remote roles" (or open roles when none are remote).
- **No chip repeats another** (`roleFacts` and `withoutRemote` in lib/jobs.ts). Next to the Remote badge, a place or job type never says "remote" again ("Remote, APAC" shows as APAC, "Remote - USA" as USA, "Full-time Remote" as Full-time; just "Remote" shows nothing). A role's team shows only when it adds to its category ("Sales" under Sales doesn't, "Frontend Engineering" under Engineering does). No two chips say the same thing.

### Lists
- **Company row:** the whole row is the link (the name has a stretched hit area); Save sits on top at the top right. Order: 44px logo, name (+ New badge), domain · policy, a two-line blurb, then a chip row with hiring badge, region, size and up to three stack tags (+N).
- **Role row:** title with an outbound arrow, workplace badge (Remote in the worldwide tint, Hybrid neutral, On-site outlined), then location · team · type, then salary and posted date.
- **Rows** are divided by hairlines; hover and keyboard focus tint the row with mist.

### Inputs
- **Search:** 48px pill in mist with a search icon on the left and a clear button on the right. 16px text so iOS doesn't zoom. Updates results 200ms after typing stops.

### Navigation
- **Phone tab bar:** four tabs (Jobs, Companies, Dashboard, More; More opens a bottom sheet of the other pages). The active tab gets a lavender pill behind the icon and ink-coloured label text. No count badges, here or on the desktop Dashboard button.
- **Desktop:** Jobs, Companies and a "More" mega menu in the top bar, the active one in a lavender pill; Dashboard sits on the right beside the account photo.
- **Account:** the signed-in person's photo. On phones it opens a bottom sheet (their name, Dashboard, Account, Sign out) that slides up over a dimmed page and closes by dragging it down, tapping outside or Escape; from tablet width up it opens a small menu under the photo.
- **Dashboard tabs:** one row under the header with a violet line under the current tab that slides to the next. On phones the row scrolls sideways and the tab you tap slides to its middle (the first and last stop at the row's ends); the line and the row move as one animation from the tap (300ms, ease-out-quart), so the line glides straight to where its tab lands.
- **Footer:** never ends above the bottom of the screen. The page is a column at least a screen tall (`app/layout.tsx`) and the main area grows, so on short pages the footer sits at the bottom edge.
- **Back:** a ghost "← All companies" button that returns to the previous screen with its state intact.

### Home page (/)
The one page in Persuade mode; everything else is the app. It proves rather than claims, using only live data:
- **The first viewport:** a centred hero over a faint dot field that fades out from the top. The Display headline with three real hiring logos inline; the search written as a sentence, "Show me [kind] jobs I can do from [country].", whose two words are custom dropdowns (`sentence-picker.tsx`: a Radix popover list with counts, a search box for countries, the time-zone country pinned first, arrows/Home/End/Enter/Escape and type-ahead, no focus ring) under violet-underlined text, with the country guessed from the device's time zone and the primary button carrying the live match count; a one-line freshness note. Below it, the **sunrise globe** (`components/home/hero-globe.tsx` and `dot-globe.ts`, our own WebGL): Earth's real land as about 17,000 dots from Natural Earth borders (`public/globe/land.bin`, built by `npm run globe:dots`), on a dark (or pale) planet with the sunrise along its rim. Land is translucent light purple, countries with open roles solid purple, the country under the pointer bright purple, and the visitor's country sunrise yellow. Flat cards, facing the viewer and fading towards the horizon, are pinned to points on the surface: the visitor's "N roles open to you", up to four of the newest roles (desktop), and, on hover, the country's name and how many roles are open there (not for the visitor's own country, which already has its card). Every card and every country with roles is clickable. It turns slowly and keeps turning on hover; grabbing it (only the globe itself, not the space around it) holds it until the pointer moves off the globe. It drags to spin and tilt (a mouse or pen tilts; touch keeps vertical scrolling, and a tap shows a country's card), settles back to its resting tilt, pauses offscreen and stands still under reduced motion; a visually hidden list carries the same roles for keyboards and screen readers. The hero ends on two rows of company tiles drifting in opposite directions (`hiring-strip.tsx`): "Most open roles" with each company's count, and "Adding roles lately" with "+N" in the hiring wash; they drift slowly (one loop takes about two minutes) and keep moving on hover; keyboard focus holds a row still.
- **Then:** the source pipeline (`sources-flow.tsx`): the hiring systems we read stream into a pulsing sun ("Every board, every hour") and out to the open roles, the companies hiring and the last day's new roles, as beams measured from the real layout (violet pulses in, sunrise pulses out; side by side on desktop, stacked on phones), with a live "checked N min ago, next check in N min" line. After it (`home-sections.tsx`), every section opens with the same head (a 1.875rem→3rem heading and a one-line case): the bento (countries ranked under a relief map of the world, pay ranges on a $0–$300K axis, who's hiring more, stacks, AI, tracker with a card file), each tile's title led by its line icon; the companies hiring now on a faint tint; three promises, each title led by its icon; and a centred close over two cards, a light "Browse on the web" and a deep-violet "Or ask your AI assistant" with the sun rising behind it.
- **Icons stand bare beside their titles**, in the violet, never in a tinted chip or circle (that reads as a template). **They move** (`animated-icons.tsx`, Lucide's geometry split into parts): each line draws itself in when its block first scrolls into view, staggered tile by tile, and each icon has one gesture when its card is hovered (the globe turns, the coin pops, the trend redraws and climbs, brackets part, the bot winks, the board's bars shift, coins bob, the shield swells and its tick redraws, the shackle lifts). Drawn and still without JavaScript or under reduced motion.
- **Hairline figures** (`hairline-figure.tsx`, the kernel and figures in `public/hairline/`): isometric line drawings that answer the pointer, made with the Hairline skill. The kernel (`kernel.js`) is copied unchanged and never edited; each figure is one file, checked with the skill's `look.mjs` (run it from a scratch folder on `public/hairline/<name>.js`). Three on the home page: the **relief** (the world's land as rounded pillars) across the countries tile, tied to the list, so pointing at a country raises its land; the **card file** (applications filed by stage, the interviewing card standing proud) in the tracker tile; the **pigeonholes** (a mail rack, one hole per region, each opening that region's jobs) on the "Browse on the web" card. Plates take the tile's surface and the one bright stroke is the violet (`.home-figure` in globals.css); a figure's frame is cropped to its drawing (`crop`), shows what's under the pointer in its corner, loads only near the viewport, and is hidden from screen readers (it repeats its card's link).
- **Sections are set apart by space and a faint tint (`bg-muted/40`), never by rules.** Home surfaces lift softly on the light page: a hairline ring plus a long, faint shadow (`surface` in `components/ui/surface.ts`). Every card on the dashboard uses the same surface: the overview's cards and "Recently updated" list, saved companies (`CompanyRow` with `card`), the saved-jobs board's job cards (at a smaller radius, on lanes rounded to fit them), the CV list, the CV editor's panels, the alerts list and the account sections. Titles carry a bare violet icon (no chip), links are violet, and cards that open something lift on hover (`liftOnHover`). Empty states stay dashed outlines, since they are places to put something rather than cards. At night shadows don't read, so a surface is a faint white wash (5% fading to 1.5%) with a white hairline and a lit top edge, and fills inside it (chips, bar tracks, bubbles) are translucent white rather than grey. Tinted sections use `.home-band`: a flat wash by day, a wash that fades in and out at night so no band has a hard edge (the footer's `.site-footer` fades in the same way). That's the one exception to the flat rule, shared by the home page and the dashboard.
- **Footer** (`site-footer.tsx`, desktop): on the faint tint, no top rule. The brand and what it is, Bluesky and GitHub pills, four link columns (Find work, The market, Popular, RemoteJobs), a slim line with credit and legal links, and the wordmark set huge and faint as the page's last word (`footer-wordmark.tsx`, `.footer-wordmark`): exactly as wide as the page's content (its size comes from the measured ink width, so the "r" and the "s" meet the content's edges), its letters filled with a gradient that darkens towards the bottom, cut off by the footer's bottom edge. The first time it comes into view the letters, sun included, rise from behind the edge one by one; then a small wave runs through them every seven seconds while it's on screen. Under reduced motion it stands still.
- **CVs** (`components/cv-maker/cv-library.tsx`, /dashboard/cv): the list of every CV the person has, the main one on its own and the copies tailored to jobs under "Tailored to jobs" with their count. Each is one row (title, then who it is or when it was edited) that opens it in the editor; on the row, Download PDF (typeset in the browser, icon-only on phones) and a "⋯" menu (Edit, Download .tex, Open in Overleaf, Read the posting and Delete copy for tailored ones). With no tailored copies, one line says how to make one. Someone without a CV sees one dashed panel: "You don't have a CV yet", Create your CV, and Import a CV. The main CV opens at /dashboard/cv/main (it's saved the first time something is typed, so "Create your CV" never leaves an empty one behind), a tailored one at /dashboard/cv/<id>; old /dashboard/cv?id=… links redirect. "Import CV" opens one popup (`import-dialog.tsx`): a dashed box to drag and drop the file into, or "Upload a file", with the file types under it; dragging a file anywhere over the CV list or the main CV opens it, and while it's open a file dropped anywhere on the page counts. On touch screens the box only says "Upload a file". A file that can't be read leaves the popup open with the reason under the box. From the list the import goes into the main CV (after a confirm if it has something in it) and the editor opens with the note of what was read.
- **Match my CV** (`components/cv-maker/match-cv.tsx`): the one CV tool on a job, an outline button beside Apply and Save (on phones, a card under the description), and "Match my CV" in a saved job's "⋯" menu on the board. It needs an account (signed out, it opens sign-in) and the paid plan (`lib/plan.ts`, checked on the server for matching, tailoring and making a copy again; without it the popup says it's part of the paid plan). It opens one popup in three parts: a head with the company's logo, the role and the company; a body that scrolls ("7 of 12 skills in the posting are on your CV", the lines about the person, "On your CV" as filled chips, "Not on your CV" as dashed ones, "Before you apply" for where-you-can-work lines, each to the end of its sentence); and a footer with "Edit main CV" and "Tailor my CV" (or "Open tailored CV"). Lines about the person come first: a red line when the role doesn't hire where their CV says they live, a grey one comparing the years asked for with the years their roles cover. Missing skills show the 12 most mentioned, then "+N more". "Tailor my CV" runs on AI tailoring: the popup's footer names the model and the provider's key it uses, or, before it's set up, says in one line what tailoring does and offers "Set up AI tailoring" (to the settings page). While it runs, the button reads "Tailoring…" with "Takes about a minute." No score. Without a CV yet, the popup is the import box ("Add your CV first"), and the match follows once the file is read. It replaced the free, on-device "Check my CV" page and the separate "Tailor my CV" button.
- **AI tailoring** (`components/cv-maker/ai-settings.tsx`, /dashboard/cv/ai, linked from the CVs header ("AI tailoring" with the provider, or "Off") and the account page): its own settings page. One sentence says what it does and that it runs on the person's own key. A `surface` card holds the Provider choice (Anthropic, OpenAI, Google Gemini, OpenRouter, each a bordered option with its logo; a pasted key switches it to its own provider), the API key field with a link to where that provider makes keys, and Save. Once saved, the card shows the provider's logo and name, "Key ending abcd · added …", Replace key, a Model select and the month's count, with Remove key. Under the card, three plain facts as a list: Cost, What's sent, Your key. Opened from a job (?next=), "Back to the job" appears once it's on. The popup on a job never asks for a key itself.
- **Tailored CVs in the list** (`components/cv-maker/cv-library.tsx`, "Tailored to jobs"): each row is the job, not a file name: the company's logo, the role, "Company · location", then "Meets 4 of 6 requirements" (from the AI fit), when it was edited and "Job closed" once the job is gone. The whole row opens the CV; Download PDF and the "⋯" menu (with "Open the job") sit above that link. The tailored copy's own header shows the role, the company with its small logo, and "Open the job".
- **A CV tailored with AI** (`components/cv-maker/tailored-fit.tsx`, above the editor of a tailored copy): "Fit for this role" in a `surface` card with the model's name small on the right, its one sentence, then anything about where they can work that isn't fine (red for a blocker, grey for "check"), then "Requirements" as rows of Yes / Partly / No (No in red) with the CV's own words under each. Under it, "Changes" (with the count and a chevron) folds open to each change: where it is, the old line struck through in grey, the new one. No score anywhere. The rewrite itself only ever rewords: `lib/cv-maker/ai-tailor.ts` drops any line that brings in a number or a skill the CV doesn't have, and skill lists may only be reordered.
- **CV maker** (`components/cv-maker/`, /dashboard/cv/main and /dashboard/cv/<id>): a calm editor beside the live PDF, in one standard format, with "← Your CVs" above its title. Every section (Contact, Summary, Remote work, then the CV's own) has the same head: a fold arrow, the heading, a count of what it holds ("2 roles", "16 skills"), the problems inside while folded, and its "⋯" menu. The head sits over a rule like the PDF's own headings and stays pinned under the site header while its section scrolls by. Everything editable sits on the same card (the site's surface, `components/ui/surface.ts`): one per section, or one per entry where a section holds several ("Role 1", "Role 2", each foldable to a one-line summary); panels never nest. What's folded is remembered on the device. Standard sections appear once, under their standard heading (the heading isn't editable, and a duplicate is merged into the first); only "Other" sections, each under its own heading, can repeat. "Import CV" (beside the export buttons on the main CV, and as a one-line prompt while the CV is empty that says the file types: PDF, Word (.docx) or text, up to 10 MB; both open the import popup) reads a PDF, Word or text CV in the browser with rules, not AI (`lib/cv-maker/import.ts`: headings, contact details from the top, entries split by their dates, or for projects by their heading rows, title/organisation/place sorted by word lists, and a project's tools from its heading row or a "Tech stack:" line), replaces the CV after a confirm if it isn't empty, and shows one note: what was read ("2 roles, 17 skills…") and to check it against the file. A project has Name, Link and "Built with" (its tools, comma-separated); the PDF sets the name with its link beside it in small type and the tools on the right of the same row, moving them to the next line (still on the right) when the row is full. Fields have short labels and no placeholders or sample values, and a new CV starts empty (the PDF never shows stand-in text). Bullets, links and simple lists are one box with an item per line, each with its dot (Enter adds one, Backspace at the start joins it to the one above, Alt+arrows move it). Bold is the one emphasis (in the summary, bullets and list items): select words and press ⌘B / Ctrl+B or the B that appears over the selection; it's stored as **markers**, drawn heavier in the editor with the markers faint (a transparent text area over the same text, faux-bold by text-stroke so letters keep their width), and printed bold in the PDF. No italic (the layout uses it for places) and no underline (it reads as a link). Each entry, row and section has one "⋯" menu (Move up, Move down, Remove) instead of icon clusters. Only real problems show, as one short line under the field (a bad email, end before start, characters the PDF can't show); tips and empty fields stay unsaid. Font (Serif or Sans-serif, each option set in its own kind of face; PDF section headings are bold and set as written in both, never small caps), paper and text size sit as segmented controls above the PDF, with the page count and a plain-text view under them. While the CV is empty, Download PDF and LaTeX are off (there's no blank page to download), the page count is hidden, and section counts only count entries with something written in them.
- **Never on the home page:** hard or coloured shadows, section rules, gradient text, eyebrow labels, status pills with a pulsing dot, product-preview cards beside the headline, or invented numbers. The globe's horizon glow is the one radial gradient, and it belongs to the sunrise.
- **The company directory lives at /companies.** The installed app (standalone display mode) never shows the home page: the logo and "/" go to /jobs.

### The market pages
Each market page has data of its own and a look of its own; no section appears on two of them.
- **Hiring market** (/market, `app/market/page.tsx`): movement over time, drawn like a stock chart. The live count of open roles counts up once (`components/charts/number-ticker.tsx`), beside the last 7 days' opened and closed (two figures, never a net: merging duplicate listings also moves the count). Under it one figure (`components/market/market-chart.tsx`): open roles as a violet line on round gridlines, and each day's volume below on the same day axis, opened rising in hiring gold and closed falling in grey; one day is read out above it (the latest, the one under the pointer, or arrow keys), with a table. Then the momentum of every company as one segmented bar (`components/charts/segmented-bar.tsx`), a gainers-and-losers board (`components/market/movers.tsx`: logo, then → now, an area sparkline, the change), paused companies as pills, a ranked leaderboard of who posted most in 30 days (big muted rank numerals, a thin violet bar), and last week's report as a sentence with links to it, every report and its Bluesky post.
- **Remote salaries** (/salaries and /salaries/<kind>, `components/salaries/`): pay only, drawn on a dollar ruler. A sentence-sized heading gives the middle half ("The middle half pay $152K–$242K"); under it a histogram of every published range by its midpoint (`pay-histogram.tsx`): one column per $25k step with empty steps kept, the middle half in solid violet and the rest faint, the median as a hairline with its value, and a ruler with ticks at every step and labels at every round $50k (the top 2% share one open-ended last column). Then typical ranges on one shared axis (`range-rows.tsx`: a bar from the median bottom to the median top, a dot at the middle posting, the range written out): by kind of work (linking to each kind's page), and by where the role is open in region tints, with a sentence on how many ranges are for US & Canada roles; a region needs ranges from 3 companies or more. The best-paid roles are cards, each range drawn on the same zero-based scale (`pay-slips.tsx`); a half-circle gauge says how many roles show pay at all (`pay-gauge.tsx`), beside "How we count".
- **State of remote hiring** (/insights): a job seeker's field guide, as a bento of `surface` cards whose headings are the findings themselves ("1% of remote roles are for juniors or interns"). Waffles of 100 cells (`components/charts/waffle.tsx`) for the level in each title (`lib/seniority.ts`; violet deepening with seniority, grey for "No level named") and for where people can apply from (region tints); a squarified treemap of kinds of work (`components/charts/treemap.tsx`, a taller layout on phones, white text only on the deepest tiles); columns for how long closed roles were open (from the daily records); a weekday heat row of when roles go up; segmented bars for how much the ten biggest hirers hold and for remote policies; stack names set in proportion to how many hiring companies use them. Nothing here repeats /market or /salaries.
- **Hiring gold for marks:** `--hiring-mark` (the sunrise, deepened to 3:1 on white) colours chart marks that mean hiring: roles opened, companies growing. Text that means hiring stays `hiring-foreground`.

### Signature: Filter sheet
On phones every filter lives in a bottom sheet (88dvh max) with grouped chip sections and a pinned footer: "Clear all" and a primary "Show N companies" that updates live as you tap.

## Do's and Don'ts

### Do:
- **Do** keep violet for actions, selection and focus only.
- **Do** pair every coloured chip with a text label (and a check for selected state).
- **Do** use pills for interactive elements and `rounded-2xl` containers for groups.
- **Do** give touch targets at least 44px on coarse pointers (`pointer-coarse:h-11`).
- **Do** design empty, loading, offline and error states that suggest the next step (one-tap filter removal, retry, a link to Saved).
- **Do** keep motion to 150–250ms ease-out state changes, and honour `prefers-reduced-motion`.

### Don't:
- **Don't** use gradient text, glassmorphism, side-stripe borders or decorative shadows.
- **Don't** add a second accent colour or use the hiring yellow for anything but hiring and notices.
- **Don't** use uppercase tracked eyebrows or numbered section markers.
- **Don't** set prose wider than 36rem.
- **Don't** hide content behind hover; everything must work by touch and keyboard.
