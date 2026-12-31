import { test } from "node:test";
import assert from "node:assert/strict";
import { dedupe, filterAlerts } from "../src/filter.js";
import { alertsFromCsv } from "../src/input.js";
import { ageInDays, containsPhrase, normalize, parseDate } from "../src/normalize.js";
import { DEFAULT_CRITERIA, type JobAlert } from "../src/types.js";

const TODAY = new Date(Date.UTC(2026, 11, 30));

function alert(partial: Partial<JobAlert>): JobAlert {
  return {
    title: "Softwareentwickler (m/w/d)",
    company: "Beispiel GmbH",
    location: "Regensburg",
    workModel: "Hybrid",
    source: "Stepstone",
    url: "",
    postedAt: "2026-12-29",
    description: "",
    ...partial,
  };
}

test("normalises umlauts and punctuation for matching", () => {
  assert.equal(normalize("München – Außendienst"), "muenchen aussendienst");
  assert.equal(containsPhrase("Full-Stack Developer", "full-stack"), true);
  assert.equal(containsPhrase("Shopware-Entwickler", "shopware"), true);
  // Whole-word: "lead" must not fire inside another word.
  assert.equal(containsPhrase("Leadership Coach", "lead"), false);
});

test("parses ISO and German dates, rejects overflow dates", () => {
  assert.equal(ageInDays("2026-12-29", TODAY), 1);
  assert.equal(ageInDays("28.12.2026", TODAY), 2);
  assert.equal(parseDate("32.13.2026"), null);
  assert.equal(parseDate("yesterday"), null);
});

test("rejects Ausbildung and Senior titles with a reason", () => {
  const result = filterAlerts(
    [
      alert({ title: "Ausbildung zum Fachinformatiker" }),
      alert({ title: "Senior Softwareentwickler Java", company: "Andere AG" }),
      alert({}),
    ],
    DEFAULT_CRITERIA,
    TODAY,
  );
  assert.equal(result.matches.length, 1);
  assert.equal(result.rejected.length, 2);
  assert.match(result.rejected[0].reason, /ausbildung/);
});

test("deduplicates the same posting from two alert services, keeps newest", () => {
  const older = alert({ source: "Indeed", postedAt: "2026-12-25", url: "https://example.com/old" });
  const newer = alert({ source: "Stepstone", postedAt: "2026-12-29", url: "https://example.com/new" });
  const { kept, removed } = dedupe([older, newer], TODAY);
  assert.equal(removed, 1);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].source, "Stepstone");
});

test("ranks preferred location and remote above distant on-site", () => {
  const result = filterAlerts(
    [
      alert({ company: "Fern AG", location: "Frankfurt am Main", workModel: "Vor Ort" }),
      alert({ company: "Nah GmbH" }),
      alert({
        company: "Remote GmbH",
        title: "Full-Stack Developer",
        location: "Remote (Deutschland)",
        workModel: "Remote",
      }),
    ],
    DEFAULT_CRITERIA,
    TODAY,
  );
  assert.equal(result.matches.length, 3);
  assert.equal(result.matches[result.matches.length - 1].alert.company, "Fern AG");
  assert.ok(result.matches[0].reasons.length >= 2);
});

test("old alerts are rejected by age, undated ones are kept", () => {
  const result = filterAlerts(
    [
      alert({ company: "Alt GmbH", postedAt: "2026-11-01" }),
      alert({ company: "Ohne Datum GmbH", postedAt: "" }),
    ],
    DEFAULT_CRITERIA,
    TODAY,
  );
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].alert.company, "Ohne Datum GmbH");
  assert.match(result.rejected[0].reason, /days ago/);
});

test("CSV input handles quoted commas and escaped quotes", () => {
  const { alerts, problems } = alertsFromCsv(
    'title,company,description\n"Softwareentwickler, Shopware","Beispiel GmbH","PHP, ""Reviews"""\n',
  );
  assert.equal(problems.length, 0);
  assert.equal(alerts[0].title, "Softwareentwickler, Shopware");
  assert.equal(alerts[0].description, 'PHP, "Reviews"');
});
