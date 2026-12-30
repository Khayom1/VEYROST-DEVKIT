import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { safeMarkdown } from "../src/review-render.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison Markdown keeps each snapshot's existing coverage in its own heading and list", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-markdown-coverage-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  const settings = path.join(root, "budget.json");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary workshop notes\n");
  fs.writeFileSync(settings, JSON.stringify({ maxFileBytes: 128 }));
  const complete = path.join(root, "complete.json");
  const one = path.join(root, "one.json");
  const two = path.join(root, "two.json");
  const run = (status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr || result.stdout);
    return result.stdout;
  };
  run(0, "snapshot", project, "--config", settings, "--output", complete);
  fs.writeFileSync(path.join(project, "first-notes.md"), "Ordinary workshop notes.\n".repeat(20));
  run(4, "snapshot", project, "--config", settings, "--output", one);
  fs.renameSync(path.join(project, "first-notes.md"), path.join(project, "second-notes.md"));
  run(4, "snapshot", project, "--config", settings, "--output", two);

  for (const [before, after, exitCode] of [[complete, complete, 0], [complete, one, 4], [one, complete, 4], [one, two, 4]]) {
    const result = JSON.parse(run(exitCode, "compare", before, after, "--format", "json"));
    const markdown = run(exitCode, "compare", before, after, "--format", "markdown");
    const coverage = markdown.match(/^## Coverage\n\n([\s\S]*?)(?=^## )/m)?.[1];
    assert.ok(coverage, "Coverage section must exist");
    const parts = coverage.split(/^### (Before|After) snapshot\n\n/m);
    assert.equal(parts.length, 5, "separate headings form a readable document outline");
    assert.deepEqual([parts[0], parts[1], parts[3]], ["", "Before", "After"]);
    for (const [label, block] of [[parts[1], parts[2]], [parts[3], parts[4]]]) {
      const data = result[label.toLowerCase()].coverage;
      const lines = block.trim().split("\n").filter(Boolean);
      const { filesRead, filesDiscovered, bytesRead } = data.counts;
      const status = data.complete ? "COMPLETE" : "INCOMPLETE";
      assert.equal(lines[0], `${status} · Read ${filesRead} of ${filesDiscovered} enumerated files · ${bytesRead} bytes read`);
      const expected = data.issues.length
        ? data.issues.map(issue => "- " + safeMarkdown(issue.code + " " + issue.path))
        : ["No coverage issues were recorded."];
      assert.deepEqual(lines.slice(1), expected, "preserve only the existing summary/issues for this snapshot");
    }
    assert.equal(result.exitCode, exitCode);
  }
});
