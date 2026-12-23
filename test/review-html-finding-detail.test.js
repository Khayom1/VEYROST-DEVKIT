import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML separates a finding's location, evidence and recommendation", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-details-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "garden");
  fs.mkdirSync(project);
  const readme = path.join(project, "README.md");
  const before = path.join(root, "before.json");
  const after = path.join(root, "after.json");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result.stdout;
  };
  fs.writeFileSync(readme, "# Neighborhood garden\n");
  run("snapshot", project, "--output", before);
  fs.writeFileSync(readme, "# Neighborhood garden\n## Installation\nCopy the plan.\n## Usage\nMark the beds.\n## License\nFor local practice.\n");
  run("snapshot", project, "--output", after);

  const compare = ["compare", before, after, "--fail-on", "none", "--format"];
  const html = run(...compare, "html");
  const persisting = html.match(/<h2 id="report-persisting"[^>]*>.*?<\/section>/)?.[0];
  const resolved = html.match(/<h2 id="report-resolved"[^>]*>.*?<\/section>/)?.[0];
  assert.ok(persisting?.includes(
    '<li class="comparison-finding"><p><strong>LOW — README is very short</strong></p>' +
    '<p><small>DOC002 · README.md</small></p><p>The README has fewer than 35 words.</p>' +
    '<p><strong>Recommendation:</strong> Add meaningful project context and practical usage instructions.</p></li>'),
  "the real CLI writes readable detail blocks for persisting findings");
  assert.ok(resolved?.includes(
    "<p><strong>Previous recommendation:</strong> Include installation, usage and license sections in the README.</p>"),
  "resolved findings label old advice rather than asking for it again");

  const plain = run(...compare, "text");
  assert.match(plain, /LOW DOC002 README\.md — README is very short\./);
});
