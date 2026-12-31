import type { JobAlert } from "./types.js";

/**
 * Minimal CSV reader for alert exports: handles quoted fields, commas
 * and newlines inside quotes, and "" escapes. Alert exports are small,
 * so clarity beats streaming here.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  return rows;
}

const HEADER_ALIASES: Record<string, keyof JobAlert> = {
  title: "title",
  jobtitle: "title",
  stelle: "title",
  company: "company",
  firma: "company",
  location: "location",
  ort: "location",
  workmodel: "workModel",
  arbeitsmodell: "workModel",
  source: "source",
  quelle: "source",
  url: "url",
  link: "url",
  postedat: "postedAt",
  datum: "postedAt",
  date: "postedAt",
  description: "description",
  beschreibung: "description",
};

export function alertsFromCsv(text: string): { alerts: JobAlert[]; problems: string[] } {
  const rows = parseCsv(text);
  if (rows.length === 0) return { alerts: [], problems: ["CSV file is empty"] };

  const headers = rows[0].map(
    (h) => HEADER_ALIASES[h.toLowerCase().replace(/[^a-z]/g, "")] ?? null,
  );
  if (!headers.includes("title")) {
    return { alerts: [], problems: ["CSV header has no title column"] };
  }

  const alerts: JobAlert[] = [];
  const problems: string[] = [];
  rows.slice(1).forEach((cells, index) => {
    const alert = emptyAlert();
    headers.forEach((key, col) => {
      if (key) alert[key] = (cells[col] ?? "").trim();
    });
    if (alert.title) alerts.push(alert);
    else problems.push(`CSV row ${index + 2}: skipped, no title`);
  });
  return { alerts, problems };
}

export function alertsFromJson(data: unknown): { alerts: JobAlert[]; problems: string[] } {
  const rows = Array.isArray(data)
    ? data
    : data !== null && typeof data === "object" && Array.isArray((data as { alerts?: unknown }).alerts)
      ? ((data as { alerts: unknown[] }).alerts)
      : null;
  if (!rows) return { alerts: [], problems: ["JSON is neither an array nor { alerts: [...] }"] };

  const alerts: JobAlert[] = [];
  const problems: string[] = [];
  rows.forEach((row, index) => {
    if (row === null || typeof row !== "object") {
      problems.push(`row ${index + 1}: skipped, not an object`);
      return;
    }
    const r = row as Record<string, unknown>;
    const alert = emptyAlert();
    (Object.keys(alert) as (keyof JobAlert)[]).forEach((key) => {
      if (typeof r[key] === "string") alert[key] = (r[key] as string).trim();
    });
    if (alert.title) alerts.push(alert);
    else problems.push(`row ${index + 1}: skipped, no title`);
  });
  return { alerts, problems };
}

function emptyAlert(): JobAlert {
  return {
    title: "",
    company: "",
    location: "",
    workModel: "",
    source: "",
    url: "",
    postedAt: "",
    description: "",
  };
}
