import test from "node:test";
import assert from "node:assert/strict";
import { renderHtml } from "../src/html-report.js";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";
import { safeHtml } from "../src/review-render.js";

const base = {
  tool: "VEYROST-DEVKIT", generatedAt: "2026-11-11T10:00:00Z",
  summary: { score: 100, grade: "A", filesScanned: 1, checksPassed: 1, checksTotal: 1, findings: 0 },
  coverage: { complete: true, issues: [], counts: { filesRead: 1, filesDiscovered: 1, bytesRead: 24 } },
  checks: [], findings: []
};

test("scan HTML gives the score value and its qualifying grade separate readable text elements", () => {
  const complete = renderHtml(base);
  const partial = renderHtml({ ...base, coverage: { ...base.coverage, complete: false, issues: [{ code: "LIMIT", path: "notes.md" }] } });
  assert.match(complete, /<p class="score"><span class="score-value">100\/100<\/span> <small class="score-grade">Grade A<\/small><\/p>/);
  assert.match(partial, /<p class="score"><span class="score-value">100\/100<\/span> <small class="score-grade">Provisional score; grade not verified<\/small><\/p>/);
  assert.match(partial, /INCOMPLETE: the score and findings describe only inspected evidence/);
});

test("all installed report locales withhold letter grades for partial or unknown coverage", () => {
  for (const locale of HTML_LOCALES) {
    const label = htmlText(locale, "Provisional score; grade not verified");
    if (locale !== "en") assert.notEqual(label, "Provisional score; grade not verified");
    for (const coverage of [undefined, {...base.coverage, complete:false, issues:[{code:"LIMIT",path:"notes.md"}]}]) {
      const html = renderHtml({...base,coverage},locale);
      assert.ok(html.includes('<small class="score-grade">'+safeHtml(label)+'</small>'));
      assert.doesNotMatch(html, /<small class="score-grade">[^<]* A<\/small>/);
      assert.ok(html.includes('<span class="score-value">100/100</span>'));
    }
  }
});
