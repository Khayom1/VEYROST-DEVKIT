import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { safeMarkdown } from "../src/review-render.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("compact human reports retain offsetting check changes without changing the gate", t => {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-check-counts-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const project = path.join(cwd, "fixture");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary fixture\n");
  fs.writeFileSync(path.join(project, "LICENSE"), "MIT License\n");
  const run = (status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, status, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  run(0, "snapshot", "fixture", "-o", "before.json");
  fs.unlinkSync(path.join(project, "LICENSE"));
  fs.writeFileSync(path.join(project, "package.json"), JSON.stringify({
    name: "ordinary-fixture", description: "Ordinary fixture", version: "1.0.0",
    scripts: { test: "node --test" }, engines: { node: ">=18" }
  }));
  run(0, "snapshot", "fixture", "-o", "after.json");
  fs.writeFileSync(path.join(cwd, "different.json"), '{"ignorePatterns":["unused-fixture.txt"]}');
  run(0, "snapshot", "fixture", "--config", "../different.json", "-o", "incompatible.json");

  for (const [exit, second, expected, expectedTg] of [
    [0, "before.json", "Check changes: regressions 0 · improvements 0",
      "Тағйироти санҷишҳо: бадшавӣ 0 · беҳбудӣ 0"],
    [0, "after.json", "Check changes: regressions 1 · improvements 1",
      "Тағйироти санҷишҳо: бадшавӣ 1 · беҳбудӣ 1"],
    [4, "incompatible.json", "Observed check changes (provisional): regressions 1 · improvements 1",
      "Тағйироти мушоҳидашудаи санҷишҳо (муваққатӣ): бадшавӣ 1 · беҳбудӣ 1"]
  ]) {
    const args = ["compare", "before.json", second];
    const canonical = run(exit, ...args, "--format", "json");
    const compact = run(exit, ...args, "--format", "summary-json");
    const full = JSON.parse(canonical), summary = JSON.parse(compact);
    assert.equal(full.score.delta, 0);
    assert.equal(full.gate.failedFindings, 0);
    assert.equal(full.comparable, exit === 0);
    const count = second === "before.json" ? 0 : 1;
    assert.equal(full.counts.checkRegressions, count);
    assert.equal(full.counts.checkImprovements, count);
    assert.deepEqual(summary.counts, full.counts);
    for (const [locale, line] of [["en", expected], ["tg", expectedTg]]) {
      const human = run(exit, ...args, "--format", "summary", "--locale", locale);
      const markdown = run(exit, ...args, "--format", "summary-md", "--locale", locale);
      assert.ok(human.split("\n").includes(line), human);
      assert.ok(markdown.split("\n").includes("- " + safeMarkdown(line)), markdown);
      assert.doesNotMatch(human + markdown, /License missing|ruleId|fingerprint|before\.json|after\.json|ordinary-fixture|package\.json/);
    }
    assert.equal(run(exit, ...args, "--format", "json"), canonical);
    assert.equal(run(exit, ...args, "--format", "summary-json"), compact);
  }
});
