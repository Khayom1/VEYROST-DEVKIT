import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scan HTML reports read and enumerated files together, even with incomplete coverage", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-counts-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Local example\n");
  fs.writeFileSync(path.join(project, "notes.md"), "An ordinary example line.\n".repeat(20));
  fs.writeFileSync(path.join(project, "palette.dat"), "blue");
  const budget = path.join(root, "budget.json");
  fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 64 }));

  function scan(format, exit, options) {
    const result = spawnSync(process.execPath, [scanner, project, "--format", format, ...options], {
      encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, exit, result.stderr);
    return result.stdout;
  }

  for (const [exit, read, options] of [[0, 2, []], [4, 1, ["--config", budget]]]) {
    const { counts, complete } = JSON.parse(scan("json", exit, options)).coverage;
    assert.equal(complete, exit === 0);
    assert.equal(counts.filesDiscovered, 3);
    assert.equal(counts.filesRead, read);
    assert.equal(counts.unsupportedFiles, 1);
    const html = scan("html", exit, options);
    const coverage = html.match(/<h2 id="report-coverage" tabindex="-1">Coverage<\/h2><p>([^<]+)<\/p>/);
    assert.ok(coverage, "Coverage starts with a readable paragraph");
    assert.equal(coverage[1], "Read " + read + " of 3 enumerated files · " + counts.bytesRead + " bytes read");
    if (exit === 4) assert.match(html, /INCOMPLETE: the score and findings/);
  }
});
