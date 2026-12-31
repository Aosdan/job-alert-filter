# Job Alert Filter

During my job search I get alerts from Stepstone, Indeed and LinkedIn
every morning. Most of them are noise for my profile: Ausbildung
places, Werkstudent roles, senior positions in cities I can't commute
to, and the same posting three times from three services. Reading
all of that by hand takes longer than writing the applications.

This is the small filter I use to triage them. It reads an alert
export (JSON or CSV), removes duplicates, rejects what clearly does
not fit, and ranks the rest — with a written reason for every score,
because I want to see why something ranked first before I open it.

## Try it

The example alerts are fictional:

```bash
npm install
npm run demo
```

```
2 match(es), 4 rejected, 1 duplicate(s) removed

1. [15] Softwareentwickler (m/w/d) Shopware — Beispiel Commerce GmbH
   Regensburg · Hybrid · Stepstone · 2026-12-29
   https://example.com/jobs/1
   why: title matches softwareentwickler, shopware (+6); preferred location Regensburg (+4); work model hybrid (+3); posted 1 day(s) ago (+2)
2. [8] Full-Stack Developer TypeScript/React — Muster Software AG
   Remote (Deutschland) · Remote · LinkedIn · 2026-12-27
   https://example.com/jobs/2
   why: title matches full-stack (+3); work model remote (+3); posted 3 day(s) ago (+2)
```

The rejected list (`--show-rejected`) names the reason for each
rejection: Ausbildung, Senior, too old, or no keyword match.

## Use it with your own alerts

Export or copy your alerts into JSON (array, or `{ "alerts": [...] }`)
or CSV with a `title` column. Fields: `title`, `company`,
`location`, `workModel`, `source`, `url`, `postedAt`, `description`.
German CSV headers (`Stelle`, `Firma`, `Ort`, `Datum`) work too.

```bash
npm run build
node dist/src/cli.js --file alerts.json --config criteria.json --show-rejected
node dist/src/cli.js --file alerts.csv --json
```

Criteria live in a JSON file (see `examples/criteria.json`):
title keywords, excluded title words (Ausbildung, Werkstudent,
Senior, …), excluded companies, preferred locations, preferred work
models, and a maximum age in days. Without `--config`, the built-in
criteria from my own search are used.

## How the ranking works

Deliberately simple and explainable, no machine learning:

- Hard rejects first: excluded title word, excluded company, no
  title keyword, or older than the age limit — each with a reason.
- Points for title keyword matches, preferred location, preferred
  work model (Remote/Hybrid), and recency.
- Duplicates (same company + title + location, or same URL) are
  removed before scoring, keeping the newest copy.
- German text is normalised for matching: umlauts, hyphens and case
  don't matter, so "Full-Stack", "fullstack" style variants and
  "München" behave as expected. Dates can be ISO or `DD.MM.YYYY`.

## Tests

```bash
npm test
```

Covers normalisation, date parsing, hard rejects, deduplication,
ranking order, the age filter and CSV quoting.

## Known limits

- It filters exports, it does not scrape Stepstone/Indeed/LinkedIn.
  Getting alerts into a file is still a manual step.
- Scoring only looks at title, location, work model and date. It
  does not judge whether the tech stack in the description fits —
  that part still needs a human, and honestly it should.
- Salary, when an alert even mentions one, is ignored.

## Next steps

- Read alerts from a forwarded e-mail (.eml) instead of manual exports
- Optional stack keywords from the description as a small bonus
- Remember already-seen postings between runs

## Requirements

Node.js >= 20. No runtime dependencies; TypeScript is only needed to
build.
