import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML describes score changes in words and marks incomplete observations", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-review-score-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  const early = path.join(root, "early.json");
  const improved = path.join(root, "improved.json");
  const partial = path.join(root, "partial.json");
  const budget = path.join(root, "budget.json");

  const run = (expected, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result.stdout;
  };

  fs.writeFileSync(path.join(project, "README.md"), "# Little workshop\n");
  run(0, "snapshot", project, "--output", early);
  fs.writeFileSync(path.join(project, "README.md"), [
    "# Little workshop",
    "This is a sample notebook for comparing two revisions of an ordinary small offline project.",
    "## Installation",
    "Copy the notebook to your personal workspace and open the example files.",
    "## Usage",
    "Read the short example and record the results in the accompanying notes.",
    "## License",
    "The example text may be reused for local testing."
  ].join("\n"));
  run(0, "snapshot", project, "--output", improved);
  fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 32 }));
  run(4, "snapshot", project, "--config", budget, "--output", partial);

  const cases = [
    [early, improved, 0, "Health score", (delta) => { assert.ok(delta > 0); return "Increased by " + delta; }],
    [improved, early, 0, "Health score", (delta) => { assert.ok(delta < 0); return "Decreased by " + Math.abs(delta); }],
    [improved, improved, 0, "Health score", (delta) => { assert.equal(delta, 0); return "No change"; }],
    [improved, partial, 4, "Observed scores (provisional)", (delta) => {
      assert.ok(delta < 0);
      return "This is not a verified score change.";
    }]
  ];
  for (const [before, after, exit, label, movement] of cases) {
    const compare = ["compare", before, after, "--fail-on", "none", "--format"];
    const json = JSON.parse(run(exit, ...compare, "json"));
    const html = run(exit, ...compare, "html");
    const summary = html.match(/<p class="score-change">(.*?)<\/p>/)?.[1];
    assert.ok(summary, "HTML contains a visible score summary");
    const plain = summary.replace(/<[^>]+>/g, "");
    assert.ok(plain.startsWith(label + ":"), plain);
    assert.ok(plain.includes("Before " + json.score.before + "/100"), plain);
    assert.ok(plain.includes("after " + json.score.after + "/100"), plain);
    assert.ok(plain.includes(movement(json.score.delta)), plain);
    if (exit === 4) assert.doesNotMatch(plain, /increased|decreased|no change/i);
    const text = run(exit, ...compare, "text");
    const summaryText = run(exit, ...compare, "summary");
    const markdown = run(exit, ...compare, "markdown");
    const scoreLines = [text, summaryText, markdown].map(output =>
      output.split("\n").find(line => /^(?:Score:|\*\*Score:\*\*) /.test(line)));
    for (const line of scoreLines) {
      assert.ok(line, "human report contains a score line");
      assert.ok(line.includes(json.score.before + " → " + json.score.after), line);
      if (exit === 4) {
        assert.match(line, /provisional/i);
        assert.match(line, /not a verified score change/);
        assert.doesNotMatch(line, /\([+-]\d+\)/);
      } else {
        assert.doesNotMatch(line, /provisional|not a verified score change/i);
      }
    }
    const delta = json.score.delta >= 0 ? "+" + json.score.delta : String(json.score.delta);
    if (exit !== 4) for (const line of scoreLines.slice(0, 2)) assert.ok(line.includes("(" + delta + ")"));
    assert.equal(JSON.parse(run(exit, ...compare, "json")).score.delta, json.score.delta);
  }
});
