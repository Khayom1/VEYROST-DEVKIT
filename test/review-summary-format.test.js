import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("summary keeps the comparison gate and coverage without listing individual findings", (t) => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-brief-review-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const project = path.join(cwd, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary fixture\n");
  const license = path.join(project, "LICENSE");
  fs.writeFileSync(license, "MIT License\n");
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
  run(0, "snapshot", "project", "-o", "before.json");
  fs.unlinkSync(license);
  run(0, "snapshot", "project", "-o", "after.json");
  fs.writeFileSync(path.join(cwd, "bounded.json"), '{"maxFileBytes":1}');
  run(4, "snapshot", "project", "--config", "../bounded.json", "-o", "partial.json");

  for (const [exit, second, threshold] of [
    [0, "before.json", "medium"], [1, "after.json", "medium"], [4, "partial.json", "none"]
  ]) {
    const args = ["compare", "before.json", second, "--fail-on", threshold];
    const json = JSON.parse(run(exit, ...args, "--json"));
    const summary = run(exit, ...args, "--format", "summary");
    const full = run(exit, ...args, "--format", "text");
    assert.ok(summary.startsWith("VEYROST REVIEW — " + json.status.toUpperCase() + "\n"));
    assert.ok(summary.includes("Exit code: " + exit + " · threshold: " + threshold));
    assert.match(summary, /Before coverage: COMPLETE/);
    assert.match(summary, exit === 4 ? /After coverage: INCOMPLETE/ : /After coverage: COMPLETE/);
    assert.ok(summary.includes("Introduced " + json.counts.introduced));
    assert.ok(summary.includes("resolved " + json.counts.resolved + " · unobserved " + json.counts.unobserved));
    assert.ok(summary.length < full.length, "summary omits detailed evidence");
    assert.doesNotMatch(summary, /License missing|^Checks:|^Introduced \(\d/m);
    if (exit === 4) {
      assert.match(summary, /\[PROVISIONAL\]/);
      assert.match(summary, /Missing findings are unobserved, never confirmed resolved/);
      assert.match(summary, /AFTER_INCOMPLETE/);
    }
    const file = "summary-" + exit + ".txt";
    run(exit, ...args, "--format=summary", "--output", file);
    assert.equal(fs.readFileSync(path.join(cwd, file), "utf8"), summary);
  }
  assert.match(run(0, "compare", "--help"), /summary.*compact/i);
});
