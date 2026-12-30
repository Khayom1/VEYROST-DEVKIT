import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const ordinaryProject = {
  "README.md": "# Local example\n\n## Installation\nPlace the example in a directory for the exercises and run the documented command from a local shell.\n\n## Usage\nThe example prints a short demonstration message and then exits.\n\n## License\nThe license is in the accompanying file.\n",
  "LICENSE": "MIT License\n",
  "CHANGELOG.md": "# Changes\n",
  "CONTRIBUTING.md": "# Contributing\n",
  "SECURITY.md": "# Project policy\n",
  ".gitignore": ".env\nnode_modules/\ncoverage/\n",
  "package.json": JSON.stringify({ name: "local-example", description: "Example", scripts: { test: "node --test" }, engines: { node: ">=18" } }),
  "test/example.test.js": "// A demonstration test fixture.\n",
  ".github/workflows/check.yml": "on: push\njobs: {}\n"
};

function reportSection(html, name) {
  const contents = html.match(new RegExp('<h2 id="report-' + name + '" tabindex="-1">[^<]+(?:<small class="report-section-coverage" id="report-[a-z]+-coverage">[^<]+</small>)?</h2>([\\s\\S]*?)<a class="report-return"'));
  assert.ok(contents, "expected scan section: " + name);
  return contents[1];
}

test("scan HTML exposes no findings as text and keeps real results in lists", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-empty-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "example");
  for (const [relative, body] of Object.entries(ordinaryProject)) {
    const file = path.join(project, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  }
  const scan = (exit, ...options) => {
    const run = spawnSync(process.execPath, [cli, project, "--format", "html", ...options], { encoding: "utf8", timeout: 10000 });
    assert.ifError(run.error);
    assert.equal(run.signal, null);
    assert.equal(run.status, exit, run.stderr);
    return run.stdout;
  };
  const empty = scan(0);
  assert.match(empty, / · 0 findings/);
  assert.doesNotMatch(empty, /finding-severity-summary/);
  assert.equal(reportSection(empty, "findings"), "<p>No findings were observed within the inspected scope.</p>");
  assert.match(reportSection(empty, "coverage"), /<p>No coverage issues were recorded\.<\/p>$/);
  assert.doesNotMatch(reportSection(empty, "coverage"), /<ul>/);

  fs.writeFileSync(path.join(project, "notes.md"), "Ordinary notes about the example.\n".repeat(32));
  const budget = path.join(root, "budget.json");
  fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 512 }));
  const partial = scan(4, "--config", budget);
  assert.match(partial, /INCOMPLETE:/);
  assert.match(partial, / · 0 findings/);
  assert.equal(reportSection(partial, "findings"), "<p>No findings were observed within the inspected scope.</p>");
  assert.match(reportSection(partial, "coverage"), /<ul><li>[^<]+: notes\.md<\/li><\/ul>$/);
  assert.doesNotMatch(reportSection(partial, "coverage"), /No coverage issues/);

  fs.unlinkSync(path.join(project, "LICENSE"));
  const populated = scan(0);
  assert.match(populated, / · 1 findings?/);
  const expected = '<p class="finding-severity-summary"><strong>Observed findings by severity:</strong> Medium: 1</p>';
  assert.ok(reportSection(populated, "findings").startsWith(expected));
  assert.equal(populated.split(expected).length, 2);
  const populatedPartial = scan(4, "--config", budget);
  assert.match(populatedPartial, /INCOMPLETE:/);
  assert.ok(reportSection(populatedPartial, "findings").startsWith(expected));
  assert.equal(populatedPartial.split(expected).length, 2);
  assert.match(reportSection(populated, "findings"), /<ul><li><strong>MEDIUM — License missing<\/strong>.*<\/li><\/ul>$/);
  assert.match(reportSection(populated, "findings"), /<p><strong>Recommendation:<\/strong> Choose a license that matches the project&#39;s intended reuse\.<\/p>/);
});
