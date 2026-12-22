import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("real comparison keeps the same README finding when the threshold changes", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-readme-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  const readme = path.join(project, "README.md");
  const before = path.join(root, "before.json");
  const after = path.join(root, "after.json");

  function run(expectedExit, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: project, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expectedExit, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  }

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
  run(0, "snapshot", ".", "--output", before);
  fs.writeFileSync(readme, "# Garden notes\n## Installation\n## Usage\n## License\n");
  run(0, "snapshot", ".", "--output", after);

  const args = ["compare", before, after, "--format", "json"];
  const defaultReport = JSON.parse(run(0, ...args));
  const lowReport = JSON.parse(run(1, ...args, "--fail-on", "low"));
  for (const report of [defaultReport, lowReport]) {
    assert.equal(report.comparable, true);
    assert.equal(report.before.coverageComplete, true);
    assert.equal(report.after.coverageComplete, true);
    assert.deepEqual(report.reasons, []);
    assert.equal(report.counts.introduced, 1);
    assert.deepEqual(report.introduced.map(({ ruleId, severity, location }) =>
      [ruleId, severity, location.file]), [["DOC002", "low", "README.md"]]);
  }

  const { status: defaultStatus, exitCode: defaultExit, failOn: defaultThreshold, gate: defaultGate, ...defaultEvidence } = defaultReport;
  const { status: lowStatus, exitCode: lowExit, failOn: lowThreshold, gate: lowGate, ...lowEvidence } = lowReport;
  assert.deepEqual([defaultStatus, defaultExit, defaultThreshold, defaultGate],
    ["pass", 0, "high", { threshold: "high", failedFindings: 0 }]);
  assert.deepEqual([lowStatus, lowExit, lowThreshold, lowGate],
    ["fail", 1, "low", { threshold: "low", failedFindings: 1 }]);
  assert.deepEqual(lowEvidence, defaultEvidence, "the threshold must not change captured evidence or reported findings");
});
