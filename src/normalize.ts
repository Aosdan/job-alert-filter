/**
 * German job alerts mix "Softwareentwickler", "Software-Entwickler" and
 * umlauts in company names. Normalising both sides the same way makes
 * keyword matching and duplicate detection behave the way a human
 * scanning the list would expect.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function containsPhrase(haystack: string, phrase: string): boolean {
  const h = ` ${normalize(haystack)} `;
  const p = normalize(phrase);
  if (!p) return false;
  // Whole-word match for single words so "lead" does not fire on
  // "Leadership" in a description, substring for phrases like
  // "full stack" inside "full stack developer".
  return p.includes(" ") ? h.includes(p) : h.includes(` ${p} `) || h.includes(` ${p}s `);
}

/** Parses ISO (2026-12-30) and German (30.12.2026) dates. Null if neither. */
export function parseDate(value: string): Date | null {
  const text = value.trim();
  let match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) return utcDate(+match[1], +match[2], +match[3]);
  match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(text);
  if (match) return utcDate(+match[3], +match[2], +match[1]);
  return null;
}

function utcDate(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  // Reject overflow dates like 32.13.2026 that Date would silently roll over.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function ageInDays(postedAt: string, today: Date): number | null {
  const posted = parseDate(postedAt);
  if (!posted) return null;
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((start - posted.getTime()) / 86_400_000);
}
