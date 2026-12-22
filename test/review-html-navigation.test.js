import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("comparison HTML links every report section to a unique focusable heading", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-navigation-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Navigation fixture\n");
  const snapshot = path.join(root, "snapshot.json");
  const htmlFile = path.join(root, "report.html");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result;
  };
  run("snapshot", project, "--output", snapshot);
  run("compare", snapshot, snapshot, "--format", "html", "--output", htmlFile);
  const html = fs.readFileSync(htmlFile, "utf8");
  const nav = html.match(/<nav aria-label="Report contents">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(nav, "HTML comparison has a named navigation landmark");
  const ids = [...nav.matchAll(/<a href="#([^"]+)">[^<]+<\/a>/g)].map((match) => match[1]);
  assert.deepEqual(ids, [
    "report-coverage", "report-introduced", "report-worsened", "report-persisting",
    "report-resolved", "report-unobserved", "report-checks",
  ]);
  for (const id of ids) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id + " exists once");
    assert.ok(html.includes('<h2 id="' + id + '" tabindex="-1">'), id + " targets a focusable heading");
  }
  assert.doesNotMatch(run("compare", snapshot, snapshot, "--format", "markdown").stdout, /Report contents|report-introduced/);
});
