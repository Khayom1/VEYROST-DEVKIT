import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

import { HTML_LOCALES, htmlText } from "../src/html-locale.js";
import { renderComparison, safeHtml, displayReportCount } from "../src/review-render.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML groups coverage by snapshot in the document outline", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-compare-coverage-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Coverage comparison fixture\n");
  fs.writeFileSync(path.join(project, "palette.dat"), "blue");
  const before = path.join(root, "before.json");
  const after = path.join(root, "after.json");
  const settings = path.join(root, "budget.json");
  fs.writeFileSync(settings, JSON.stringify({ maxFileBytes: 128 }));
  const run = (expectedStatus, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
    return result.stdout;
  };
  run(0, "snapshot", project, "--output", before);
  fs.writeFileSync(path.join(project, "notes.md"), "Ordinary workshop notes.\n".repeat(20));
  run(4, "snapshot", project, "--config", settings, "--output", after);

  const complete = run(0, "compare", before, before, "--format", "html");
  const mixed = run(4, "compare", before, after, "--format", "html");
  const reversed = run(4, "compare", after, before, "--format", "html");
  const group = (html, label) => {
    const match = html.match(new RegExp('<h3 id="report-coverage-' + label.toLowerCase() +
      '" tabindex="-1">' + label + " snapshot</h3>(.*?)</div>"));
    assert.ok(match, label + " has a level-three heading under Coverage");
    return match[1];
  };
  for (const label of ["Before","After"]) {
    assert.match(group(complete, label), /<p>COMPLETE · Read 1 of 2 enumerated files · \d+ bytes read<\/p><p>No coverage issues were recorded\.<\/p>/);
    assert.doesNotMatch(group(complete, label), /<ul>/);
  }
  for (const [html, completeSide, partialSide] of [[mixed, "Before", "After"], [reversed, "After", "Before"]]) {
    assert.match(group(html, completeSide), /<p>COMPLETE · Read 1 of 2 enumerated files/);
    assert.doesNotMatch(group(html, completeSide), /notes\.md/);
    assert.match(group(html, partialSide), /<p>INCOMPLETE · Read 1 of 3 enumerated files.*<ul><li>\S+ notes\.md<\/li><\/ul>/);
    assert.match(html, /Comparison is provisional/);
  }
  const text = run(4, "compare", before, after, "--format", "text");
  assert.match(text, /before: COMPLETE · Read 1 of 2 enumerated files/);
  assert.match(text, /after: INCOMPLETE · Read 1 of 3 enumerated files/);
  const brief = run(4, "compare", before, after, "--format", "summary");
  assert.match(brief, /Before coverage: COMPLETE · Read 1 of 2 enumerated files/);
  assert.match(brief, /After coverage: INCOMPLETE · Read 1 of 3 enumerated files/);
  const result = JSON.parse(run(4, "compare", before, after, "--format", "json"));
  for (const locale of HTML_LOCALES) {
    const html = renderComparison(result, "html", locale);
    for (const label of ["Before", "After"]) {
      const { coverage } = result[label.toLowerCase()];
      const c = coverage.counts;
      const localized = safeHtml(htmlText(locale, coverage.complete ? "COMPLETE" : "INCOMPLETE")) + " · " +
        safeHtml(htmlText(locale, "Read {read} of {discovered} enumerated files · {bytes} bytes read", {
          read: displayReportCount(c.filesRead), discovered: displayReportCount(c.filesDiscovered), bytes: displayReportCount(c.bytesRead)
        }));
      assert.ok(html.includes("<p>" + localized + "</p>"), locale + " " + label);
    }
  }
});
