import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("an accepted after snapshot is reusable as before evidence, its comparison report is not", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-next-baseline-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "garden");
  fs.mkdirSync(project);
  const readme = path.join(project, "README.md");
  const short = "# Local garden\n## Installation\n## Usage\n## License\n";
  const complete = [
    "# Local garden",
    "Keep a simple notebook describing planting, maintenance, and observations from every garden bed throughout the season.",
    "## Installation",
    "Copy the example notebook into a local folder before editing.",
    "## Usage",
    "Record the date before adding notes on what changed.",
    "## License",
    "Use these sample notes for local practice.",
    "",
  ].join("\n");

  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result;
  }

  const report = "review-change-1.json";
  const before = "before.json";
  const accepted = "after-change-1.json";
  const next = "after-change-2.json";
  fs.writeFileSync(readme, short);
  run(0, "snapshot", "./garden", "--output", before);
  fs.writeFileSync(readme, complete);
  run(0, "snapshot", "./garden", "--output", accepted);

  const options = ["--fail-on", "low", "--format", "json"];
  run(0, "compare", before, accepted, ...options, "--output", report);
  const reportBytes = fs.readFileSync(path.join(root, report));
  const previousReview = JSON.parse(reportBytes.toString("utf8"));
  assert.equal(previousReview.status, "pass");
  assert.deepEqual(previousReview.resolved.map(({ ruleId }) => ruleId), ["DOC002"]);

  fs.writeFileSync(readme, short);
  run(0, "snapshot", "./garden", "--output", next);
  const wrong = run(2, "compare", report, next, ...options, "--output", "not-created.json");
  assert.equal(wrong.stdout, "");
  assert.match(wrong.stderr, /Invalid snapshot/i);
  assert.equal(fs.existsSync(path.join(root, "not-created.json")), false);
  assert.deepEqual(fs.readFileSync(path.join(root, report)), reportBytes);

  const comparison = JSON.parse(run(1, "compare", accepted, next, ...options).stdout);
  assert.equal(comparison.comparable, true);
  assert.equal(comparison.status, "fail");
  assert.equal(comparison.gate.failedFindings, 1);
  assert.deepEqual(comparison.introduced.map(({ ruleId, location }) => [ruleId, location.file]), [["DOC002", "README.md"]]);
});
