import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("summary-json exposes only existing aggregate outcome and preserves the comparison exit", (t) => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-local-summary-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const project = path.join(cwd, "fixture-project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary project\n");
  fs.writeFileSync(path.join(project, "private-example-file.txt"), "Ordinary fixture content\n");
  fs.writeFileSync(path.join(project, "LICENSE"), "MIT License\n");
  const run = (exit, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, exit, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };

  run(0, "snapshot", "fixture-project", "-o", "before.json");
  fs.unlinkSync(path.join(project, "LICENSE"));
  run(0, "snapshot", "fixture-project", "-o", "after.json");
  fs.writeFileSync(path.join(cwd, "bounded.json"), '{"maxFileBytes":1}');
  run(4, "snapshot", "fixture-project", "--config", "../bounded.json", "-o", "partial.json");
  fs.writeFileSync(path.join(cwd, "different.json"), '{"ignorePatterns":["private-example-file.txt"]}');
  run(0, "snapshot", "fixture-project", "--config", "../different.json", "-o", "incompatible.json");

  const cases = [
    [0, "before.json", "medium", "pass"],
    [1, "after.json", "medium", "fail"],
    [4, "partial.json", "none", "incomplete"],
    [4, "incompatible.json", "none", "incompatible"]
  ];
  const coverage = (side) => ({
    complete: side.coverage.complete,
    filesRead: side.coverage.counts.filesRead,
    filesDiscovered: side.coverage.counts.filesDiscovered,
    bytesRead: side.coverage.counts.bytesRead
  });
  for (const [exit, after, threshold, status] of cases) {
    const args = ["compare", "before.json", after, "--fail-on", threshold];
    const raw = run(exit, ...args, "--json");
    const full = JSON.parse(raw);
    assert.equal(full.status, status);
    assert.equal(run(exit, ...args, "--format", "json"), raw);
    const rendered = run(exit, ...args, "--format", "summary-json");
    const compact = JSON.parse(rendered);
    assert.deepEqual(compact, {
      kind: "veyrost-review-comparison-summary",
      schemaVersion: 1,
      status,
      exitCode: exit,
      comparable: full.comparable,
      failOn: full.failOn,
      reasons: full.reasons,
      counts: full.counts,
      gate: full.gate,
      score: full.score,
      coverage: { before: coverage(full.before), after: coverage(full.after) }
    });
    assert.ok(rendered.length < raw.length);
    assert.doesNotMatch(rendered, /private-example-file|fixture-project|before\.json|after\.json|fingerprint|digest|generatedAt|policyFingerprint|ruleId|location|"checks":|"issues":|"introduced":\s*\[/i);
    assert.equal(compact.score.provisional, exit === 4);
    if (status === "incomplete") {
      assert.ok(raw.includes("private-example-file.txt"), "full evidence retains a fixture path");
      assert.ok(compact.reasons.includes("AFTER_INCOMPLETE"));
      assert.equal(compact.counts.resolved, 0);
    }
    if (status === "incompatible") assert.ok(compact.reasons.includes("POLICY_MISMATCH"));
    run(exit, ...args, "--format=summary-json", "-o", `compact-${status}.json`);
    assert.equal(fs.readFileSync(path.join(cwd, `compact-${status}.json`), "utf8"), rendered);
  }

  const invalid = (args) => {
    const result = spawnSync(process.execPath, [cli, "compare", "before.json", "after.json",
      "--format", "summary-json", "--output", "never-written.json", ...args], {
      cwd, encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(fs.existsSync(path.join(cwd, "never-written.json")), false);
    return result.stderr;
  };
  assert.match(invalid(["--json"]), /supplied more than once/);
  assert.match(invalid(["--locale", "tg"]), /--locale requires --format html or summary/);
  assert.match(run(0, "compare", "--help"), /summary-json/);
});
