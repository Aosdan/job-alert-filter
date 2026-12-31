import { ageInDays, containsPhrase, normalize } from "./normalize.js";
import type {
  Criteria,
  FilterResult,
  JobAlert,
  RejectedAlert,
  ScoredAlert,
} from "./types.js";

/**
 * The same posting usually arrives from two or three alert services
 * with slightly different titles. Dedupe on normalised
 * company + title + location (and on URL when present), keeping the
 * newest copy because its link is the one most likely to still work.
 */
export function dedupe(alerts: JobAlert[], today: Date): { kept: JobAlert[]; removed: number } {
  const entries: JobAlert[] = [];
  const indexByKey = new Map<string, number>();
  let removed = 0;
  for (const alert of alerts) {
    const keys = [
      `${normalize(alert.company)}|${normalize(alert.title)}|${normalize(alert.location)}`,
    ];
    if (alert.url) keys.push(`url:${alert.url.trim().toLowerCase()}`);

    const existingIndex = keys
      .map((k) => indexByKey.get(k))
      .find((i) => i !== undefined);
    if (existingIndex === undefined) {
      const index = entries.push(alert) - 1;
      for (const k of keys) indexByKey.set(k, index);
      continue;
    }
    removed++;
    const existing = entries[existingIndex];
    const existingAge = ageInDays(existing.postedAt, today) ?? Number.MAX_SAFE_INTEGER;
    const newAge = ageInDays(alert.postedAt, today) ?? Number.MAX_SAFE_INTEGER;
    if (newAge < existingAge) entries[existingIndex] = alert;
    // Point every key (old and new) at the surviving entry, otherwise
    // the replaced copy's URL key would resurrect it in the result.
    for (const k of keys) indexByKey.set(k, existingIndex);
  }
  return { kept: entries, removed };
}

export function filterAlerts(
  alerts: JobAlert[],
  criteria: Criteria,
  today: Date,
  problems: string[] = [],
): FilterResult {
  const { kept, removed } = dedupe(alerts, today);
  const matches: ScoredAlert[] = [];
  const rejected: RejectedAlert[] = [];

  for (const alert of kept) {
    const reject = (reason: string) => rejected.push({ alert, reason });

    const excludedWord = criteria.excludeTitleWords.find((w) =>
      containsPhrase(alert.title, w),
    );
    if (excludedWord) {
      reject(`title contains excluded word "${excludedWord}"`);
      continue;
    }
    if (
      criteria.excludeCompanies.some(
        (c) => normalize(c) === normalize(alert.company),
      )
    ) {
      reject("company is on the exclude list");
      continue;
    }

    const matchedKeywords = criteria.titleKeywords.filter((k) =>
      containsPhrase(alert.title, k),
    );
    if (matchedKeywords.length === 0) {
      reject("no title keyword matched");
      continue;
    }

    const age = ageInDays(alert.postedAt, today);
    if (criteria.maxAgeDays > 0 && age !== null && age > criteria.maxAgeDays) {
      reject(`posted ${age} days ago (limit ${criteria.maxAgeDays})`);
      continue;
    }

    // Scoring is deliberately simple and explainable: every point has a
    // reason string, because I want to see *why* something ranked first
    // before I spend time opening it.
    let score = 0;
    const reasons: string[] = [];
    score += matchedKeywords.length * 3;
    reasons.push(`title matches ${matchedKeywords.join(", ")} (+${matchedKeywords.length * 3})`);

    const location = criteria.preferredLocations.find((l) =>
      containsPhrase(alert.location, l),
    );
    if (location) {
      score += 4;
      reasons.push(`preferred location ${location} (+4)`);
    }

    const modelText = `${alert.workModel} ${alert.location} ${alert.description}`;
    const model = criteria.preferredWorkModels.find((m) => containsPhrase(modelText, m));
    if (model) {
      score += 3;
      reasons.push(`work model ${model} (+3)`);
    }

    if (age !== null) {
      if (age <= 3) {
        score += 2;
        reasons.push(`posted ${age} day(s) ago (+2)`);
      } else if (age <= 7) {
        score += 1;
        reasons.push(`posted ${age} days ago (+1)`);
      } else {
        reasons.push(`posted ${age} days ago (+0)`);
      }
    } else if (alert.postedAt) {
      reasons.push(`unparseable date "${alert.postedAt}" (+0)`);
    }

    matches.push({ alert, score, reasons, ageDays: age });
  }

  matches.sort(
    (a, b) =>
      b.score - a.score ||
      (a.ageDays ?? 9999) - (b.ageDays ?? 9999) ||
      a.alert.title.localeCompare(b.alert.title),
  );

  return { matches, rejected, duplicatesRemoved: removed, problems };
}

export function formatText(result: FilterResult, showRejected: boolean): string {
  const lines: string[] = [];
  lines.push(
    `${result.matches.length} match(es), ${result.rejected.length} rejected, ` +
      `${result.duplicatesRemoved} duplicate(s) removed`,
  );
  lines.push("");
  result.matches.forEach((match, index) => {
    const a = match.alert;
    lines.push(`${index + 1}. [${match.score}] ${a.title} — ${a.company}`);
    const meta = [a.location, a.workModel, a.source, a.postedAt].filter(Boolean).join(" · ");
    if (meta) lines.push(`   ${meta}`);
    if (a.url) lines.push(`   ${a.url}`);
    lines.push(`   why: ${match.reasons.join("; ")}`);
  });
  if (showRejected && result.rejected.length > 0) {
    lines.push("");
    lines.push("Rejected:");
    for (const { alert, reason } of result.rejected) {
      lines.push(`- ${alert.title} — ${alert.company}: ${reason}`);
    }
  }
  for (const problem of result.problems) lines.push(`Warning: ${problem}`);
  return lines.join("\n") + "\n";
}
