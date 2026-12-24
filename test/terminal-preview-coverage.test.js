import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("a bounded terminal recommendation preview is independent of scan coverage", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-preview-coverage-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local project\n");
  fs.writeFileSync(path.join(project, "notes.md"), "# Ordinary local notes\n");
  const config = path.join(root, "one-file-limit.json");
  fs.writeFileSync(config, '{"maxFiles":1}\n');

  const run = (status, args) => {
    const result = spawnSync(process.execPath, [scanner, project, ...args],
      { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  for (const [status, options] of [[0, []], [4, ["--config", config]]]) {
    const data = JSON.parse(run(status, [...options, "--format", "json"]));
    const text = run(status, [...options, "--format", "text"]);
    assert.equal(data.coverage.complete, status === 0);
    assert.match(text, status === 0 ? /^COMPLETE for the declared scan policy/m : /^INCOMPLETE:/m);
    const total = data.findings.filter(item => item.recommendation).length;
    if (status === 0) assert.ok(total > 10, "an ordinary complete report must exercise the preview limit");
    const preview = text.match(/^Recommended next steps(?: \(showing \d+ of \d+\))?:\n([\s\S]*)$/m);
    const steps = preview ? preview[1].trim().split("\n") : [];
    assert.equal(steps.length, Math.min(10, total));
  }
});
