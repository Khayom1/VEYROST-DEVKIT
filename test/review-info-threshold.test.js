import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("info is a comparison-only threshold, independent of snapshot config", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-info-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const baseline = path.join(root, "baseline");
  const candidate = path.join(root, "candidate");
  fs.mkdirSync(baseline);
  fs.mkdirSync(candidate);
  for (const project of [baseline, candidate]) {
    fs.writeFileSync(path.join(project, "README.md"), "# Local garden notes\n");
  }
  fs.writeFileSync(path.join(baseline, "CONTRIBUTING.md"), "# Contributing\n\nAdd short garden notes and review them together.\n");
  const before = path.join(root, "before.json");
  const after = path.join(root, "after.json");
  const none = path.join(root, "scanner-none.json");
  const info = path.join(root, "invalid-scanner-info.json");
  const rejected = path.join(root, "rejected.json");
  fs.writeFileSync(none, JSON.stringify({ failOn: "none" }));
  fs.writeFileSync(info, JSON.stringify({ failOn: "info" }));

  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      encoding: "utf8", timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, expected, result.stderr || result.stdout);
    return result.stdout;
  }

  // Both captures are complete; scanner configuration is not a review gate.
  run(0, "snapshot", baseline, "--config", none, "--output", before);
  run(0, "snapshot", candidate, "--config", none, "--output", after);
  assert.equal(run(2, "snapshot", candidate, "--config", info, "--output", rejected), "");
  assert.equal(fs.existsSync(rejected), false);

  const args = ["compare", before, after, "--format", "json"];
  const ordinary = JSON.parse(run(0, ...args, "--fail-on", "low"));
  const inclusive = JSON.parse(run(1, ...args, "--fail-on", "info"));
  assert.equal(ordinary.comparable, true);
  assert.equal(inclusive.comparable, true);
  assert.deepEqual(ordinary.introduced.map(({ ruleId, severity }) => [ruleId, severity]), [["DOC010", "info"]]);
  assert.deepEqual(inclusive.introduced, ordinary.introduced, "both thresholds use the same observed evidence");
  assert.deepEqual(ordinary.gate, { threshold: "low", failedFindings: 0 });
  assert.deepEqual(inclusive.gate, { threshold: "info", failedFindings: 1 });
});

test("scanner exit gates can change without changing capture policy or observed findings", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-threshold-policy-"));
  t.after(() => fs.rmSync(root, { recursive:true, force:true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Garden notes\n");
  const none = path.join(root,"none.json"), low = path.join(root,"low.json");
  fs.writeFileSync(none, JSON.stringify({failOn:"none"}));
  fs.writeFileSync(low, JSON.stringify({failOn:"low"}));
  const before = path.join(root,"before.json"), after = path.join(root,"after.json");
  const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
  const run = (entry,status,...args) => {
    const result = spawnSync(process.execPath,[entry,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,status,result.stderr || result.stdout);
    return result.stdout;
  };
  const ordinary = JSON.parse(run(scanner,0,project,"--config",none,"--json"));
  const strict = JSON.parse(run(scanner,1,project,"--config",none,"--json","--strict"));
  assert.equal(ordinary.coverage.complete,true);
  assert.ok(ordinary.findings.length > 0);
  assert.deepEqual(strict.findings,ordinary.findings);
  assert.equal(strict.coverage.policyFingerprint,ordinary.coverage.policyFingerprint);
  run(cli,0,"snapshot",project,"--config",none,"--output",before);
  run(cli,0,"snapshot",project,"--config",low,"--output",after);
  const comparison = JSON.parse(run(cli,0,"compare",before,after,"--format","json","--fail-on","low"));
  assert.equal(comparison.comparable,true);
  assert.deepEqual(comparison.introduced,[]);
  assert.deepEqual(comparison.worsened,[]);
  assert.ok(comparison.persisting.length > 0);
  const docs = fs.readFileSync(new URL("../docs/cli-reference.md",import.meta.url),"utf8");
  assert.match(docs,/overrides the configured\s+threshold with `low`/);
  assert.match(docs,/differ only in `failOn` remain comparable/);
});
