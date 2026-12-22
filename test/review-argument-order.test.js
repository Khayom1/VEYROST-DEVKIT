import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison uses the two snapshot arguments in order, not the capture sequence or filenames", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-direction-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "baseline"));
  fs.mkdirSync(path.join(root, "candidate"));
  fs.writeFileSync(path.join(root, "candidate", "README.md"),
    "# Neighborhood garden\n## Installation\n## Usage\n## License\n");
  fs.writeFileSync(path.join(root, "baseline", "README.md"), [
    "# Neighborhood garden",
    "",
    "This project records plantings, seasonal changes, and shared tasks for our community garden.",
    "",
    "## Installation",
    "Open these plain text notes in any editor and keep a local copy.",
    "",
    "## Usage",
    "Record the date, plant variety, and the reason for each garden task.",
    "",
    "## License",
    "See the license file for reuse terms.",
    ""
  ].join("\n"));

  function run(expectedCode, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: root, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expectedCode, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  }

  const baseline = "z-baseline.json";
  const candidate = "a-candidate.json";
  // The candidate is captured first and sorts first, but is not the baseline.
  run(0, "snapshot", "./candidate", "--output", candidate);
  run(0, "snapshot", "./baseline", "--output", baseline);
  const evidence = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const compare = (code, before, after) =>
    JSON.parse(run(code, "compare", before, after, "--fail-on", "low", "--format", "json"));

  const forward = compare(1, baseline, candidate);
  const reversed = compare(0, candidate, baseline);
  for (const [report, before, after] of [[forward, baseline, candidate], [reversed, candidate, baseline]]) {
    assert.equal(report.comparable, true);
    assert.deepEqual(report.reasons, []);
    for (const [side, file] of [["before", before], ["after", after]]) {
      const snapshot = evidence(file);
      assert.equal(report[side].digest, snapshot.digest.value);
      assert.equal(report[side].generatedAt, snapshot.report.generatedAt);
      assert.equal(report[side].coverageComplete, true);
    }
  }

  assert.deepEqual(forward.gate, { threshold: "low", failedFindings: 1 });
  assert.deepEqual(reversed.gate, { threshold: "low", failedFindings: 0 });
  assert.deepEqual(forward.resolved, []);
  assert.deepEqual(reversed.introduced, []);
  assert.deepEqual(forward.introduced.map(({ ruleId, location }) =>
    [ruleId, location.file]), [["DOC002", "README.md"]]);
  assert.deepEqual(forward.introduced, reversed.resolved);
  assert.ok(forward.score.delta < 0);
  assert.equal(reversed.score.delta, -forward.score.delta);
});
