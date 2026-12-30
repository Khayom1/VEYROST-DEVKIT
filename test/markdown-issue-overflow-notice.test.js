import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));

test("Markdown explains a real retained issue overflow only on the affected capture", t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-md-issue-limit-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  const config = path.join(root, "config.json");
  fs.writeFileSync(config, JSON.stringify({maxIssues:2, maxFileBytes:128, failOn:"none"}));
  fs.writeFileSync(path.join(project, "small.txt"), "ordinary fixture");
  const run = (cli, status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {encoding:"utf8", timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr || result.stdout);
    return result.stdout;
  };
  const capture = (name, count, expectedIssues) => {
    const artifact = path.join(root,name+".json");
    const report = JSON.parse(run(scanner,4,project,"--config",config,"--json"));
    assert.equal(report.coverage.counts.failedReads,count);
    assert.deepEqual(report.coverage.issues, expectedIssues);
    const markdown = run(scanner,4,project,"--config",config,"--format","markdown");
    run(review,4,"snapshot",project,"--config",config,"--output",artifact);
    return {artifact,markdown};
  };
  const note = /The coverage issue list exceeded its retention limit\. MAX\\_ISSUES replaces the last issue slot; the number of omitted issues is not recorded\. Resolve underlying coverage problems and recapture\./;
  for (const name of ["first","second"]) fs.writeFileSync(path.join(project,name+".txt"),"ordinary oversized note\n".repeat(20));
  const first = {code:"MAX_FILE_BYTES",path:"first.txt"};
  const atCap = capture("at-cap",2,[first,{code:"MAX_FILE_BYTES",path:"second.txt"}]);
  assert.doesNotMatch(atCap.markdown,note);
  fs.writeFileSync(path.join(project,"third.txt"),"ordinary oversized note\n".repeat(20));
  const overflow = capture("overflow",3,[first,{code:"MAX_ISSUES",path:"."}]);
  assert.match(overflow.markdown,note);
  assert.match(overflow.markdown,/\*\*MAX\\_ISSUES\*\*: \./);
  const before=fs.readFileSync(atCap.artifact), after=fs.readFileSync(overflow.artifact);
  const markdown=run(review,4,"compare",atCap.artifact,overflow.artifact,"--format","markdown","--fail-on","none");
  const coverage=markdown.split("## Coverage\n")[1].split("\n## ")[0];
  const [beforeSection,afterSection]=coverage.split("### After snapshot");
  assert.doesNotMatch(beforeSection,note);
  assert.match(afterSection,note);
  assert.match(afterSection,/INCOMPLETE/);
  assert.deepEqual(fs.readFileSync(atCap.artifact),before);
  assert.deepEqual(fs.readFileSync(overflow.artifact),after);
});
