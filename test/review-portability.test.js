import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test("real review preserves existing hygiene findings across checkout and artifact directories", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-review-portability-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const checkouts = ["original checkout", "нусхаи нав"];
  const captureDir = path.join(root, "captures");
  const reviewDir = path.join(root, "review evidence");
  fs.mkdirSync(captureDir);
  fs.mkdirSync(reviewDir);

  const captures = checkouts.map((name, index) => {
    const checkout = path.join(root, name);
    fs.mkdirSync(checkout);
    fs.writeFileSync(path.join(checkout, "README.md"), "# Garden log\n\nNotes on local plants.\n");
    const filename = `capture-${index}.json`;
    const output = path.join(captureDir, filename);
    run(checkout, "snapshot", ".", "--output", output);
    const text = fs.readFileSync(output, "utf8");
    assert.ok(!text.includes(name), "capture must not include the checkout directory name");
    const { report: { generatedAt, ...evidence } } = JSON.parse(text);
    assert.equal(evidence.coverage.complete, true);
    assert.ok(evidence.findings.some(({ ruleId, location }) => ruleId === "DOC002" && location.file === "README.md"));
    fs.renameSync(output, path.join(reviewDir, filename));
    return { filename, evidence };
  });

  assert.deepEqual(captures[1].evidence, captures[0].evidence, "capture time is the only varying report field");
  const result = JSON.parse(run(reviewDir, "compare", ...captures.map(({ filename }) => filename), "--format", "json", "--fail-on", "low"));
  assert.equal(result.comparable, true);
  assert.equal(result.status, "pass");
  assert.equal(result.score.delta, 0);
  assert.equal(result.gate.failedFindings, 0);
  assert.equal(result.counts.persisting, captures[0].evidence.findings.length);
  for (const kind of ["introduced", "worsened", "resolved", "unobserved"]) assert.deepEqual(result[kind], []);
});
