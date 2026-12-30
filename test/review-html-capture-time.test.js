import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML identifies both captured snapshots without exposing their paths", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-time-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "garden-project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Garden notes\n");
  fs.writeFileSync(path.join(project, "notes.md"), "Water the mint on Saturday.\n".repeat(20));
  const budget = path.join(root, "budget.json");
  fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 64 }));

  function run(args, exit) {
    const result = spawnSync(process.execPath, [review, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, exit, result.stderr);
    return result.stdout;
  }

  const before = path.join(root, "garden-before.json");
  const after = path.join(root, "garden-after.json");
  run(["snapshot", project, "--output", before], 0);
  run(["snapshot", project, "--config", budget, "--output", after], 4);
  const beforeTime = JSON.parse(fs.readFileSync(before)).report.generatedAt;
  const afterTime = JSON.parse(fs.readFileSync(after)).report.generatedAt;
  assert.notEqual(beforeTime, afterTime);

  // The user's Before/After selection is authoritative, not timestamp order.
  for (const [left, right, leftTime, rightTime, exit] of [
    [before, before, beforeTime, beforeTime, 0],
    [before, after, beforeTime, afterTime, 4],
    [after, before, afterTime, beforeTime, 4]
  ]) {
    const html = run(["compare", left, right, "--format", "html"], exit);
    const sides = [...html.matchAll(/<h3 id="report-coverage-(?:before|after)" tabindex="-1">(Before snapshot|After snapshot)<\/h3><p>Captured: <time datetime="([^"]+)">([^<]+)<\/time><\/p>/g)];
    assert.deepEqual(sides.map((match) => match.slice(1)), [
      ["Before snapshot", leftTime, leftTime.replace("T", " ").replace(/Z$/, " UTC")],
      ["After snapshot", rightTime, rightTime.replace("T", " ").replace(/Z$/, " UTC")]
    ]);
    assert.ok(!html.includes("garden-before.json"), "private local filenames are not displayed");
    assert.ok(!html.includes("garden-after.json"), "private local filenames are not displayed");
    assert.ok(!html.includes(project), "absolute project path is not displayed");
    for (const format of ["text", "markdown"]) {
      const detailed = run(["compare", left, right, "--format", format], exit);
      assert.ok(detailed.includes("Before snapshot captured: " + leftTime.replace("T", " ").replace(/Z$/, " UTC")));
      assert.ok(detailed.includes("After snapshot captured: " + rightTime.replace("T", " ").replace(/Z$/, " UTC")));
      assert.ok(!detailed.includes(root));
      assert.ok(!detailed.includes("garden-before.json"));
      assert.ok(!detailed.includes("garden-after.json"));
    }
    const compact = run(["compare", left, right, "--format", "summary"], exit);
    const json = run(["compare", left, right, "--format", "summary-json"], exit);
    for (const time of [leftTime, rightTime]) {
      assert.ok(!compact.includes(time.replace("T", " ").replace(/Z$/, " UTC")));
      assert.ok(!json.includes(time));
    }
  }
});
