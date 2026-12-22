import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("a README repair can pass the review while a strict full scan still fails", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-garden-review-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  const readme = path.join(project, "README.md");
  const before = path.join(root, "before.json");
  const after = path.join(root, "after.json");

  function run(entry, expectedCode, ...args) {
    const result = spawnSync(process.execPath, [entry, ...args], {
      cwd: project, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expectedCode, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  }

  fs.writeFileSync(readme, "# Garden notes\n## Installation\n## Usage\n## License\n");
  run(review, 0, "snapshot", ".", "--output", before);
  fs.writeFileSync(readme, [
    "# Garden notes",
    "This project keeps a small log of plants and garden tasks throughout the year.",
    "## Installation",
    "Download the notes, open them in any plain text editor, and keep them offline.",
    "## Usage",
    "Write the date and describe what changed near the path.",
    "## License",
    "See the license file for reuse terms.",
    ""
  ].join("\n"));
  run(review, 0, "snapshot", ".", "--output", after);

  const comparison = JSON.parse(run(review, 0, "compare", before, after, "--fail-on", "low", "--format", "json"));
  assert.equal(comparison.status, "pass");
  assert.equal(comparison.exitCode, 0);
  assert.equal(comparison.comparable, true);
  assert.equal(comparison.before.coverageComplete, true);
  assert.equal(comparison.after.coverageComplete, true);
  assert.deepEqual(comparison.gate, { threshold: "low", failedFindings: 0 });
  assert.deepEqual(comparison.introduced, []);
  assert.deepEqual(comparison.worsened, []);
  assert.deepEqual(comparison.unobserved, []);
  assert.deepEqual(comparison.resolved.map(({ ruleId, location }) =>
    [ruleId, location.file]), [["DOC002", "README.md"]]);
  assert.equal(comparison.checks.find(({ id }) => id === "readme").change, "improved");
  assert.ok(comparison.score.delta > 0);
  assert.equal(comparison.score.provisional, false);
  assert.ok(comparison.persisting.length > 0);

  const strict = JSON.parse(run(scanner, 1, ".", "--strict", "--format", "json"));
  assert.equal(strict.coverage.complete, true);
  assert.equal(strict.summary.score, comparison.score.after);
  assert.ok(strict.summary.score < 80);
  assert.ok(strict.findings.length > 0);
  assert.ok(strict.findings.every(({ ruleId }) => ruleId !== "DOC002"));
});
