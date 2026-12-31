import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { formatTerminal } from "../src/report.js";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("terminal output discloses when its recommended next steps are only a preview", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-preview-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local project\n");
  const run = (args) => {
    const result = spawnSync(process.execPath, [scanner, project, ...args],
      { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  const report = JSON.parse(run(["--format", "json"]));
  const total = report.findings.filter(item => item.recommendation).length;
  assert.ok(total > 10, "ordinary README-only fixture must exercise the existing preview limit");
  const text = run(["--format", "text"]);
  const heading = `Recommended next steps (showing 10 of ${total}):`;
  assert.ok(text.includes(heading + "\n"), "truncation must be visible in the text report");
  const preview = text.split(heading + "\n")[1].trim();
  assert.equal(preview.split("\n").length, 10, "the existing preview limit must stay at ten");
  assert.match(preview, /^1\. /);
  assert.match(preview, /\n10\. [^\n]+$/);
  const findings = report.findings.map((item,index) => ({item,number:index+1})).filter(({item}) => item.recommendation);
  for (const [index,{item,number}] of findings.slice(0,10).entries()) {
    assert.ok(text.includes("Finding "+number+": "+item.severity.toUpperCase()+" "+item.ruleId+" "));
    assert.equal(preview.split("\n")[index], (index+1)+". Finding "+number+": "+item.recommendation);
  }
});

test("the recommendation preview label stays simple when all existing steps fit", () => {
  const makeReport = (count) => ({
    summary: { score: 80, grade: "B", filesScanned: 1 },
    checks: [],
    findings: Array.from({ length: count }, () => ({
      severity: "info", ruleId: "fixture", title: "Ordinary note", message: "Example text", recommendation: "Review the notes"
    }))
  });
  assert.doesNotMatch(formatTerminal(makeReport(0)), /Recommended next steps/);
  const completePreview = formatTerminal(makeReport(10));
  assert.match(completePreview, /^Recommended next steps:$/m);
  assert.doesNotMatch(completePreview, /showing 10 of/);
});

test("recommendations retain the matching finding number across missing and repeated advice", () => {
  const report = {
    summary: { score: 80, grade: "B", filesScanned: 1 },
    checks: [], findings: [
      {severity:"info",ruleId:"A",title:"One",message:"Ordinary note"},
      {severity:"info",ruleId:"B",title:"Two",message:"Ordinary note",recommendation:"Read the guide"},
      {severity:"info",ruleId:"C",title:"Three",message:"Ordinary note",recommendation:"Read the guide"}
    ]
  };
  const text = formatTerminal(report);
  assert.match(text,/^Finding 1: INFO A/m);
  assert.match(text,/^Finding 2: INFO B/m);
  assert.match(text,/^Finding 3: INFO C/m);
  assert.match(text,/^1\. Finding 2: Read the guide$/m);
  assert.match(text,/^2\. Finding 3: Read the guide$/m);
  assert.doesNotMatch(text,/^\d+\. Finding 1:/m);
});
