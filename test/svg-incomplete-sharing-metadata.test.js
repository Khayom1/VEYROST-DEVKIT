import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("an incomplete visual report still carries the provisional score in accessible text", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-svg-sharing-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local project\n");
  fs.writeFileSync(path.join(project, "notes.md"), "# Ordinary local notes\n".repeat(10));
  const config = path.join(root, "one-byte-bound.json");
  fs.writeFileSync(config, '{"maxFileBytes":64}\n');

  const run = (format, ...options) => {
    const result = spawnSync(process.execPath, [scanner, project, "--config", config,
      "--format", format, ...options], { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 4, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  const data = JSON.parse(run("json"));
  assert.equal(data.coverage.complete, false);
  const score = data.summary.score;
  assert.ok(Number.isInteger(score));
  for (const format of ["svg", "badge"]) {
    const filename = format + ".svg";
    run(format, "--output", filename);
    const visual = fs.readFileSync(path.join(root, filename), "utf8");
    assert.match(visual, /^<svg\b/);
    assert.match(visual, /<text[^>]*>[^<]*INCOMPLETE/i, "the visible artwork discloses incomplete coverage");
    if (format === "svg") {
      assert.match(visual, new RegExp("<desc[^>]*>[^<]*provisional observed score " + score + "\\b", "i"));
      assert.match(visual, /<text x="270" y="370"[^>]*>NOT VERIFIED<\/text>/);
      const {filesRead, filesDiscovered}=data.coverage.counts;
      assert.ok(filesRead < filesDiscovered);
      assert.ok(visual.includes(filesRead + "/" + filesDiscovered + " FILES READ"));
      assert.ok(visual.includes("Files enumerated: " + filesDiscovered + ". Files read: " + filesRead + "."));

    } else {
      assert.match(visual, new RegExp('aria-label="[^"]*provisional observed score ' + score + '/100', "i"));
    }
  }
});
