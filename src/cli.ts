#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { alertsFromCsv, alertsFromJson } from "./input.js";
import { filterAlerts, formatText } from "./filter.js";
import { parseDate } from "./normalize.js";
import { DEFAULT_CRITERIA, type Criteria } from "./types.js";

const USAGE = `Usage:
  node dist/src/cli.js --file alerts.json [--config criteria.json]
                       [--json] [--show-rejected] [--today YYYY-MM-DD]

Input is a JSON array (or { alerts: [...] }) or a CSV export with a
title column. Without --config the built-in criteria are used.
--today exists so results are reproducible in tests and demos.`;

async function main(argv: string[]): Promise<number> {
  let file: string | null = null;
  let configFile: string | null = null;
  let json = false;
  let showRejected = false;
  let today = new Date();

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--file") file = argv[++i] ?? null;
    else if (arg === "--config") configFile = argv[++i] ?? null;
    else if (arg === "--json") json = true;
    else if (arg === "--show-rejected") showRejected = true;
    else if (arg === "--today") {
      const value = argv[++i] ?? "";
      const parsed = parseDate(value);
      if (!parsed) {
        console.error(`--today needs a date like 2026-12-30, got "${value}"`);
        return 2;
      }
      today = parsed;
    } else if (arg === "--help" || arg === "-h") {
      console.log(USAGE);
      return 0;
    } else {
      console.error(`Unknown argument: ${arg}\n\n${USAGE}`);
      return 2;
    }
  }

  if (!file) {
    console.error(USAGE);
    return 2;
  }

  let criteria: Criteria = DEFAULT_CRITERIA;
  if (configFile) {
    try {
      const raw = JSON.parse(await readFile(configFile, "utf8")) as Partial<Criteria>;
      criteria = { ...DEFAULT_CRITERIA, ...raw };
    } catch (error) {
      console.error(`Could not read config "${configFile}": ${(error as Error).message}`);
      return 2;
    }
  }

  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    console.error(`Could not read "${file}": ${(error as Error).message}`);
    return 2;
  }

  const parsed = file.toLowerCase().endsWith(".csv")
    ? alertsFromCsv(text)
    : alertsFromJson(JSON.parse(text) as unknown);

  const result = filterAlerts(parsed.alerts, criteria, today, parsed.problems);
  process.stdout.write(
    json ? JSON.stringify(result, null, 2) + "\n" : formatText(result, showRejected),
  );
  return 0;
}

process.exitCode = await main(process.argv.slice(2));
