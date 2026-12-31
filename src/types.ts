export interface JobAlert {
  title: string;
  company: string;
  location: string;
  /** e.g. "Remote", "Hybrid", "Vor Ort" — free text from the alert. */
  workModel: string;
  source: string;
  url: string;
  /** ISO date (YYYY-MM-DD) or German DD.MM.YYYY, as alerts deliver both. */
  postedAt: string;
  description: string;
}

export interface Criteria {
  /** At least one must appear in the title (case/umlaut-insensitive). */
  titleKeywords: string[];
  /** Any of these in the title rejects the alert outright. */
  excludeTitleWords: string[];
  excludeCompanies: string[];
  /** Locations that earn points, e.g. ["Regensburg"]. */
  preferredLocations: string[];
  /** Work models that earn points, e.g. ["remote", "hybrid"]. */
  preferredWorkModels: string[];
  /** Alerts older than this are rejected. 0 disables the age filter. */
  maxAgeDays: number;
}

export interface ScoredAlert {
  alert: JobAlert;
  score: number;
  reasons: string[];
  ageDays: number | null;
}

export interface RejectedAlert {
  alert: JobAlert;
  reason: string;
}

export interface FilterResult {
  matches: ScoredAlert[];
  rejected: RejectedAlert[];
  duplicatesRemoved: number;
  problems: string[];
}

export const DEFAULT_CRITERIA: Criteria = {
  titleKeywords: ["softwareentwickler", "software developer", "full-stack", "fullstack", "web developer", "shopware"],
  excludeTitleWords: ["ausbildung", "werkstudent", "praktikum", "senior", "lead", "head of"],
  excludeCompanies: [],
  preferredLocations: ["Regensburg"],
  preferredWorkModels: ["remote", "hybrid"],
  maxAgeDays: 30,
};
