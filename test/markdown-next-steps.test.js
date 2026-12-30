import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { renderMarkdown } from "../src/markdown-report.js";
import { safeMarkdown } from "../src/review-render.js";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scanner Markdown connects the bounded next steps to numbered findings and explains the cap", (t) => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-markdown-steps-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Ordinary local example\n");
  function run(format) {
    const result = spawnSync(process.execPath, [cli, project, "--format", format],
      { cwd: root, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  const json = JSON.parse(run("json"));
  const markdown = run("markdown");
  const available = json.findings.map((finding, index) => ({ finding, number: index + 1 }))
    .filter(({finding}) => finding.recommendation);
  assert.ok(available.length > 12, "fixture exercises an actually truncated next-step summary");
  const findings = markdown.split("## Findings\n")[1].split("## Next steps\n")[0];
  const steps = markdown.split("## Next steps\n")[1].split("\n---")[0];
  assert.ok(steps.includes("Only the first 12 of " + available.length + " recorded recommendations are shown below, in finding order (" + (available.length - 12) + " omitted from this summary)."));
  const severitySummary = ["Critical", "High", "Medium", "Low", "Info"]
    .filter(label => json.summary.severity[label.toLowerCase()] > 0)
    .map(label => label + ": " + json.summary.severity[label.toLowerCase()]).join(" · ");
  assert.ok(severitySummary);
  assert.ok(findings.includes("**Observed findings by severity:** " + severitySummary));
  assert.equal(findings.split("\n").filter(line => /^\d+\. /.test(line)).length, json.findings.length);
  const rendered = steps.split("\n").filter(line => /^\d+\. /.test(line));
  assert.equal(rendered.length, 12, "the existing bound stays unchanged");
  for (const [index, {finding, number}] of available.slice(0, 12).entries()) {
    assert.ok(findings.includes(number + ". **" + safeMarkdown(finding.severity.toUpperCase()) + " — " + safeMarkdown(finding.title) + "**"));
    assert.equal(rendered[index], (index + 1) + ". **Finding " + number + ":** " + safeMarkdown(finding.recommendation));
  }
});

test("Markdown keeps finding numbers when some entries have no next step", () => {
  const report = {
    tool: "VEYROST-DEVKIT", generatedAt: "2026-12-24T00:00:00Z",
    summary: { score: 80, grade: "B", filesScanned: 1, checksPassed: 1, checksTotal: 1, findings: 3 },
    checks: [], findings: [
      { severity: "info", title: "First", message: "Ordinary note." },
      { severity: "info", title: "Second", message: "Ordinary note.", recommendation: "Read the guide." },
      { severity: "info", title: "Third", message: "Ordinary note.", recommendation: "Update the example." },
    ],
  };
  const markdown = renderMarkdown(report);
  const steps = markdown.split("## Next steps\n")[1].split("\n---")[0];
  assert.doesNotMatch(steps, /Only the first 12/);
  assert.match(steps, /1\. \*\*Finding 2:\*\* Read the guide\./);
  assert.match(steps, /2\. \*\*Finding 3:\*\* Update the example\./);
  assert.doesNotMatch(steps, /Finding 1:/);
});


test("Markdown never presents an incomplete or unknown scan grade as verified", () => {
  const report = {
    tool: "VEYROST-DEVKIT", generatedAt: "2026-12-28T00:00:00Z",
    summary: { score: 97, grade: "A", filesScanned: 1, checksPassed: 1, checksTotal: 1, findings: 0 },
    checks: [], findings: [],
  };
  const incomplete = { complete: false, counts: { filesRead: 1, bytesRead: 12 },
    issues: [{ code: "fixture", path: "fixture.txt" }] };
  for (const coverage of [undefined, incomplete]) {
    const rendered = renderMarkdown({ ...report, coverage });
    assert.match(rendered, /Observed score \(provisional\) \| \*\*97\/100\*\* \(grade not verified\)/);
    assert.doesNotMatch(rendered, /97\/100 \(A\)/);
  }
  const complete = { ...incomplete, complete: true, issues: [] };
  assert.match(renderMarkdown({ ...report, coverage: complete }), /Health score \| \*\*97\/100 \(A\)\*\*/);
});

test("Markdown severity triage displays only recorded positive integer counts", () => {
  const base = {
    tool: "VEYROST-DEVKIT", summary: {
      score: 80, grade: "B", filesScanned: 2, checksPassed: 1, checksTotal: 1, findings: 3,
      severity: {critical: 0, high: 1, medium: 2, low: "4", info: -1},
    },
    checks: [], findings: [
      {severity: "high", title: "A", message: "First note."},
      {severity: "medium", title: "B", message: "Second note."},
      {severity: "medium", title: "C", message: "Third note."},
    ],
  };
  for (const coverage of [undefined, {complete: false, issues: []}, {complete: true, issues: []}]) {
    const text = renderMarkdown({...base, coverage});
    const section = text.split("## Findings\n")[1].split("## Next steps")[0];
    assert.match(section, /\*\*Observed findings by severity:\*\* High: 1 · Medium: 2/);
    assert.doesNotMatch(section, /Critical:|Low:|Info:/);
    assert.match(section, /1\. \*\*HIGH — A/);
    if (coverage?.complete !== true) assert.ok(section.indexOf("Coverage ") < section.indexOf("Observed findings"));
  }
  assert.doesNotMatch(renderMarkdown({...base, summary: {...base.summary, severity: undefined}}),
    /Observed findings by severity/);
  assert.doesNotMatch(renderMarkdown({...base, findings: []}), /Observed findings by severity/);
});

test("the recommendation cap counts only recorded actions, not all findings", () => {
  const items = Array.from({length:17}, (_,i) => ({
    severity:"info", title:"Note "+i, message:"Ordinary local note.",
    ...(i === 0 || i === 8 ? {} : {recommendation:"Check note "+i+"."}),
  }));
  const report = {
    tool:"VEYROST-DEVKIT", summary:{score:80,grade:"B",findings:17},
    coverage:{complete:true,issues:[]}, checks:[], findings:items,
  };
  const steps = renderMarkdown(report).split("## Next steps\n")[1].split("\n---")[0];
  assert.match(steps,/first 12 of 15 recorded recommendations.*3 omitted/);
  assert.match(steps,/1\. \*\*Finding 2:\*\*/);
  assert.match(steps,/12\. \*\*Finding 14:\*\*/);
  assert.doesNotMatch(steps,/Finding 15:/);
  const exact = renderMarkdown({...report,findings:items.slice(0,14)}).split("## Next steps\n")[1];
  assert.doesNotMatch(exact,/omitted from this summary/);
});
