import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("recapturing the original baseline with the same scope restores a real review gate", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-scope-recapture-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const baseline = path.join(root, "baseline");
  const candidate = path.join(root, "candidate");
  const artifacts = path.join(root, "review-artifacts");
  for (const checkout of [baseline, candidate]) {
    fs.mkdirSync(path.join(checkout, "generated"), { recursive: true });
    fs.writeFileSync(path.join(checkout, "generated", "notes.txt"), "Regenerated garden notes.\n");
  }
  fs.mkdirSync(artifacts);
  const shared = "review-artifacts/shared-policy.json";
  fs.writeFileSync(path.join(root, shared), JSON.stringify({ ignorePatterns: ["generated/**"] }));
  fs.writeFileSync(path.join(baseline, "README.md"), [
    "# Local garden",
    "This project tracks garden beds and records watering and planting observations.",
    "## Installation",
    "Copy the notebook samples into a local folder.",
    "## Usage",
    "Write the date and describe each change.",
    "## License",
    "Use these sample notes for local practice.",
    "",
  ].join("\n"));
  fs.writeFileSync(path.join(candidate, "README.md"), "# Local garden\n## Installation\n## Usage\n## License\n");

  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result.stdout;
  }

  const original = "review-artifacts/original.json";
  const alignedBefore = "review-artifacts/baseline-aligned.json";
  const alignedAfter = "review-artifacts/candidate-aligned.json";
  run(0, "snapshot", "./baseline", "--output", original);
  const originalBytes = fs.readFileSync(path.join(root, original));
  run(0, "snapshot", "./candidate", "--config", "../" + shared, "--output", alignedAfter);
  const compare = ["--fail-on", "low", "--format", "json"];
  const mismatch = JSON.parse(run(4, "compare", original, alignedAfter, ...compare));
  assert.equal(mismatch.status, "incompatible");
  assert.deepEqual(mismatch.reasons, ["POLICY_MISMATCH"]);
  assert.equal(mismatch.score.provisional, true);
  assert.equal(mismatch.comparable, false);
  assert.equal(mismatch.before.coverage.complete, true);
  assert.equal(mismatch.after.coverage.complete, true);
  const observed = mismatch.checks.find(check => check.id === "readme");
  assert.deepEqual([observed.before.points, observed.after.points, observed.change], [15, 12, "worsened"]);
  assert.ok(mismatch.counts.checkRegressions >= 1);
  const guide = fs.readFileSync(new URL("../docs/review.md", import.meta.url), "utf8");
  assert.match(guide, /When `comparable` is false, the classifications and aggregate check\s+counts are observed differences, not verified improvements or regressions/);
  assert.match(guide, /15\/15 README points and a\s+complete candidate only 12\/15/);
  assert.match(guide, /Older reports\s+may omit the marker/);
  assert.match(guide, /A standalone copy of a check table is not a gate result/);
  assert.equal(mismatch.before.coverage.counts.filesRead, 2);
  assert.equal(mismatch.after.coverage.counts.filesRead, 1);

  run(0, "snapshot", "./baseline", "--config", "../" + shared, "--output", alignedBefore);
  const result = JSON.parse(run(1, "compare", alignedBefore, alignedAfter, ...compare));
  assert.equal(result.comparable, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.score.provisional, false);
  const verified = result.checks.find(check => check.id === "readme");
  assert.deepEqual(verified, observed);
  assert.equal(result.before.coverage.counts.filesRead, 1);
  assert.equal(result.after.coverage.counts.filesRead, 1);
  assert.equal(result.gate.failedFindings, 1);
  assert.deepEqual(result.introduced.map(({ ruleId, location }) => [ruleId, location.file]), [["DOC002", "README.md"]]);
  assert.deepEqual(fs.readFileSync(path.join(root, original)), originalBytes, "older evidence is retained unmodified");
});
