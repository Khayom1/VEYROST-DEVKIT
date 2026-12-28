import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const reference = fs.readFileSync(new URL("../docs/cli-reference.md", import.meta.url), "utf8");
const guide = fs.readFileSync(new URL("../docs/report-selection.md", import.meta.url), "utf8");
const scan = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("documented switch recovery and provisional comparison guidance preserve machine contracts", t => {
  assert.match(reference, /--strict=false.*--json=true/);
  assert.match(reference, /older revisions may report an unknown option/);
  assert.match(guide, /This is not a verified score change/);
  assert.match(guide, /Machine JSON keeps\s+the existing numeric `score.delta` and `score.provisional` fields/);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-display-guide-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.mkdirSync(path.join(cwd, "project"));
  fs.writeFileSync(path.join(cwd, "project", "README.md"), "# Local fixture\n");
  const run = (cli, ...args) => {
    const r = spawnSync(process.execPath, [cli,...args], {cwd, encoding:"utf8", timeout:10000});
    assert.ifError(r.error); return r;
  };
  for (const flag of ["--strict=false", "--json=true"]) {
    const r = run(scan, "project", flag, "--output", "invalid.json");
    assert.equal(r.status, 2);
    assert.equal(r.stdout, "");
    assert.equal(fs.existsSync(path.join(cwd,"invalid.json")), false);
  }
  assert.equal(run(scan,"project","--format=json","--output","valid.json").status,0);
  assert.equal(run(review,"snapshot","project","--output","before.json").status,0);
  fs.writeFileSync(path.join(cwd,"project","notes.md"),"Local notes.\n".repeat(20));
  fs.writeFileSync(path.join(cwd,"budget.json"),'{"maxFileBytes":32}');
  assert.equal(run(review,"snapshot","project","--config",path.join(cwd,"budget.json"),"--output","after.json").status,4);
  const args=["compare","before.json","after.json","--fail-on","none","--format"];
  const full=run(review,...args,"json");
  const compact=run(review,...args,"summary-json");
  assert.equal(full.status,4); assert.equal(compact.status,4);
  const a=JSON.parse(full.stdout), b=JSON.parse(compact.stdout);
  assert.equal(a.comparable,false); assert.equal(b.comparable,false);
  assert.equal(a.score.provisional,true); assert.equal(typeof a.score.delta,"number");
  assert.deepEqual(b.score,a.score);
  const human = run(review,...args,"text");
  assert.equal(human.status,4); assert.match(human.stdout,/PROVISIONAL/);
  const html = run(review,...args,"html");
  assert.equal(html.status,4); assert.match(html.stdout,/This is not a verified score change/);
});
