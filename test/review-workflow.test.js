import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createSnapshot, validateSnapshot, serializeSnapshot, readSnapshot, MAX_SNAPSHOT_BYTES } from "../src/review-snapshot.js";
import { compareSnapshots } from "../src/review-compare.js";
import { renderComparison, safeTerminal } from "../src/review-render.js";
import { parseReviewArgs } from "../src/review-cli.js";
import { writeOutput } from "../src/output.js";
import { formatTerminal } from "../src/report.js";
import { renderMarkdown } from "../src/markdown-report.js";
import { renderHtml } from "../src/html-report.js";
import { renderSvg } from "../src/svg-report.js";
import { renderBadge } from "../src/badge.js";
import { summarizeReport } from "../src/summary.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const clone = (value) => JSON.parse(JSON.stringify(value));
const cli = fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
function finding(material = "synthetic-a", options = {}) {
  const file = options.file || "src/settings.js";
  return {ruleId:"SECRET002",title:"Untrusted source title",message:"Never copy source excerpts",severity:"high",
    location:{file,line:options.line || 1},recommendation:"Untrusted recommendation",
    fingerprint:hash("SECRET002|" + file + "|" + material),...options};
}
function report(findings = [], options = {}) {
  const complete = options.complete ?? true;
  const severity = {critical:0,high:0,medium:0,low:0,info:0};
  for(const item of findings) severity[item.severity] += 1;
  return {schemaVersion:2,tool:"VEYROST-DEVKIT",version:"0.3.0",generatedAt:"2026-12-15T15:00:00.000Z",
    repository:"/private/repository/never-export",summary:{score:findings.length?0:100,grade:findings.length?"F":"A",
      label:"Untrusted label",filesScanned:2,checksPassed:findings.length?0:1,checksTotal:1,findings:findings.length,severity},
    checks:[{id:"secrets",passed:!findings.length,points:findings.length?0:20,possible:20,findings}],
    findings,
    coverage:{complete,limits:{maxFiles:2,maxFileBytes:1048576,maxTotalBytes:16777216,maxDirectories:5000,maxEntries:50000,
      maxDepth:32,maxFindings:1000,maxIssues:200,maxConfigBytes:65536},
      counts:{entriesVisited:2,directoriesVisited:1,filesDiscovered:2,filesRead:2,bytesRead:64,
        excludedEntries:0,symlinksSkipped:0,unsupportedFiles:0,binaryFiles:0,failedReads:0,findings:findings.length},
      issues:complete?[]:[{code:"MAX_FILES",path:"."}],policyFingerprint:options.policy || hash("test-policy")}};
}
function snapshot(findings = [], options = {}) { return createSnapshot(report(findings,options)); }
function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-review-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  return root;
}
function run(args) {
  const result = spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
  assert.equal(result.error,undefined);
  return result;
}

test("snapshot projects only portable generic evidence and preserves duplicate occurrences", () => {
  const token = ["ghp_","Z".repeat(40)].join("");
  const source = report([finding(),finding()]);
  source.findings[0].message = token;
  source.findings[0].title = token.slice(0,12);
  source.source = token;
  const evidence = createSnapshot(source);
  const text = serializeSnapshot(evidence);
  assert.equal(evidence.report.findings.length,2);
  assert.equal(evidence.report.findings[0].fingerprint,evidence.report.findings[1].fingerprint);
  assert.ok(!text.includes(token) && !text.includes(token.slice(0,12)));
  assert.ok(!text.includes(source.repository));
  assert.ok(!Object.hasOwn(evidence.report.checks[0],"findings"));
  assert.equal(validateSnapshot(JSON.parse(text)).digest.value,evidence.digest.value);
});

test("snapshot digest is order-independent but rejects changed evidence", () => {
  const evidence = snapshot([finding()]);
  const reversed = JSON.parse(JSON.stringify(evidence),(key,value) => value && typeof value === "object" && !Array.isArray(value) ?
    Object.fromEntries(Object.entries(value).reverse()) : value);
  assert.equal(validateSnapshot(reversed).digest.value,evidence.digest.value);
  evidence.report.generatedAt = "2026-12-15T16:00:00.000Z";
  assert.throws(() => validateSnapshot(evidence),/digest does not match/);
});

test("snapshot rejects unsupported schemas, arbitrary presentation and unknown keys", () => {
  for(const mutate of [
    (s) => { s.schemaVersion=99; },
    (s) => { s.report.schemaVersion=1; },
    (s) => { s.report.generatedAt="2026-02-31T15:00:00.000Z"; },
    (s) => { s.report.repository="/private/path"; },
    (s) => { s.report.findings[0].message="source excerpt"; },
    (s) => { s.report.findings[0].fingerprint="not-a-digest"; },
    (s) => { s.report.checks.push({...s.report.checks[0]}); },
    (s) => { s.report.coverage.issues.push({code:"READ_ERROR",path:"."}); },
    (s) => { s.report.coverage.counts.filesRead=3; },
    (s) => { s.report.coverage.limits.maxFiles=100001; },
    (s) => { s.report.summary.findings=0; },
    (s) => { s.report.summary.score=99; }
  ]) {
    const value=snapshot([finding()]); mutate(value);
    assert.throws(() => validateSnapshot(value),/Invalid snapshot/);
  }
  assert.throws(() => createSnapshot({schemaVersion:1}),/schema-2 coverage/);
});

test("snapshot rejects traversal, absolute, ambiguous and oversized paths", () => {
  for(const file of ["../escape","a/../escape","/absolute","C:/absolute","a\\b","a//b","a/./b","a\0b","a\u001bb","a\u202eb","x".repeat(4097)]) {
    const value=snapshot([finding()]); value.report.findings[0].location.file=file;
    assert.throws(() => validateSnapshot(value),/finding path/);
  }
});

test("bounded snapshot reader rejects oversize, invalid UTF-8, malformed and symbolic inputs", (t) => {
  const root=temporary(t), good=path.join(root,"good.json");
  fs.writeFileSync(good,serializeSnapshot(snapshot()));
  assert.equal(readSnapshot(good).report.coverage.complete,true);
  const huge=path.join(root,"huge.json");
  const fd=fs.openSync(huge,"w");
  try { fs.ftruncateSync(fd,MAX_SNAPSHOT_BYTES+1); } finally { fs.closeSync(fd); }
  assert.throws(() => readSnapshot(huge),/input size/);
  const invalid=path.join(root,"invalid.json");
  fs.writeFileSync(invalid,Buffer.from([0xff,0xff]));
  assert.throws(() => readSnapshot(invalid),/UTF-8/);
  fs.writeFileSync(invalid,'{"bad":');
  assert.throws(() => readSnapshot(invalid),/valid JSON/);
  assert.throws(() => readSnapshot(root),/regular file/);
  const link=path.join(root,"link.json");
  fs.symlinkSync(good,link,"file");
  assert.throws(() => readSnapshot(link),/symbolic link/);
});

test("unchanged debt, line moves and duplicate occurrences do not invent regressions", () => {
  const before=snapshot([finding(),finding()]);
  const after=snapshot([finding("synthetic-a",{line:25}),finding("synthetic-a",{line:25})]);
  const result=compareSnapshots(before,after);
  assert.equal(result.exitCode,0);
  assert.deepEqual(result.counts,{introduced:0,persisting:2,resolved:0,worsened:0,unobserved:0,checkRegressions:0,checkImprovements:0});
  const extra=compareSnapshots(before,snapshot([finding(),finding(),finding()]));
  assert.equal(extra.exitCode,1);
  assert.equal(extra.counts.introduced,1);
  assert.equal(extra.counts.persisting,2);
});

test("material rotation and renames conservatively produce introduced and resolved occurrences", () => {
  for(const changed of [finding("rotated-value"),finding("synthetic-a",{file:"src/renamed.js"})]) {
    const result=compareSnapshots(snapshot([finding()]),snapshot([changed]));
    assert.equal(result.exitCode,1);
    assert.equal(result.counts.introduced,1);
    assert.equal(result.counts.resolved,1);
  }
});

test("severity worsening fails, while equal-severity debt matches before an added duplicate", () => {
  const before=snapshot([finding()]);
  const worse=snapshot([finding("synthetic-a",{severity:"critical"})]);
  assert.equal(compareSnapshots(before,worse).counts.worsened,1);
  assert.equal(compareSnapshots(before,worse).exitCode,1);
  const extra=snapshot([finding(),finding("synthetic-a",{severity:"critical"})]);
  const result=compareSnapshots(before,extra);
  assert.equal(result.counts.persisting,1);
  assert.equal(result.counts.introduced,1);
  assert.equal(result.counts.worsened,0);
  assert.equal(result.introduced[0].severity,"critical");
});

test("explicit thresholds apply to new risk and never hide old debt", () => {
  const after=snapshot([finding("medium",{severity:"medium"})]);
  assert.equal(compareSnapshots(snapshot(),after).exitCode,0);
  assert.equal(compareSnapshots(snapshot(),after,{failOn:"medium"}).exitCode,1);
  assert.equal(compareSnapshots(snapshot(),after,{failOn:"none"}).exitCode,0);
  assert.equal(compareSnapshots(after,after,{failOn:"info"}).counts.persisting,1);
  assert.throws(() => compareSnapshots(after,after,{failOn:"typo"}),/fail-on/);
});

test("incomplete evidence never reports unobserved findings resolved or permits a clean gate", () => {
  for(const beforeComplete of [false,true]) for(const afterComplete of [false,true]) {
    if(beforeComplete && afterComplete) continue;
    const result=compareSnapshots(snapshot([finding()],{complete:beforeComplete}),snapshot([],{complete:afterComplete}),{failOn:"none"});
    assert.equal(result.exitCode,4);
    assert.equal(result.status,"incomplete");
    assert.equal(result.comparable,false);
    assert.equal(result.counts.resolved,0);
    assert.equal(result.counts.unobserved,1);
    assert.equal(result.score.provisional,true);
  }
});

test("policy, version and check-policy mismatches are incomparable", () => {
  const before=snapshot([finding()]);
  const differentPolicy=snapshot([],{policy:hash("different-scope")});
  const versionReport=report([]); versionReport.version="0.4.0";
  const checkReport=report([]); checkReport.checks[0].possible=40; checkReport.checks[0].points=40;
  for(const after of [differentPolicy,createSnapshot(versionReport),createSnapshot(checkReport)]) {
    const result=compareSnapshots(before,after,{failOn:"none"});
    assert.equal(result.exitCode,4);
    assert.equal(result.status,"incompatible");
    assert.equal(result.counts.resolved,0);
    assert.equal(result.counts.unobserved,1);
  }
});

test("completed removal resolves findings and records check/score improvements", () => {
  const result=compareSnapshots(snapshot([finding()]),snapshot());
  assert.equal(result.exitCode,0);
  assert.equal(result.counts.resolved,1);
  assert.equal(result.counts.checkImprovements,1);
  assert.equal(result.score.delta,100);
});

test("review arguments reject swallowed flags and preserve explicit dash-prefixed paths", () => {
  for(const option of ["--output","-o","--config"]) {
    assert.throws(() => parseReviewArgs(["snapshot",option]),/requires a value/);
    assert.throws(() => parseReviewArgs(["snapshot",option,"--help"]),/requires a value/);
  }
  assert.equal(parseReviewArgs(["snapshot","--output=--report.json"]).output,"--report.json");
  assert.equal(parseReviewArgs(["compare","--","-before.json","-after.json"]).before,"-before.json");
  assert.throws(() => parseReviewArgs(["compare","a","b","--config","x"]),/Unsupported option/);
  assert.throws(() => parseReviewArgs(["snapshot","--output","a","--output","b"]),/more than once/);
  assert.throws(() => parseReviewArgs(["compare","a","b","--fail-on","bogus"]),/fail-on/);
});

test("real compare CLI renders JSON/HTML and returns the regression gate code", (t) => {
  const root=temporary(t), before=path.join(root,"before.json"), after=path.join(root,"after.json");
  fs.writeFileSync(before,serializeSnapshot(snapshot()));
  fs.writeFileSync(after,serializeSnapshot(snapshot([finding()])));
  const result=run(["compare",before,after,"--format","json"]);
  assert.equal(result.status,1,result.stderr);
  assert.equal(JSON.parse(result.stdout).counts.introduced,1);
  const html=path.join(root,"review.html");
  const saved=run(["compare",before,after,"--format=html","--output",html]);
  assert.equal(saved.status,1,saved.stderr);
  assert.match(fs.readFileSync(html,"utf8"),/<!doctype html>/);
  assert.equal(run(["compare",before,after,"--output",html]).status,2);
  assert.equal(run(["--help"]).status,0);
  assert.equal(run(["snapshot","--help"]).status,0);
  assert.equal(run(["compare"]).status,2);
});

test("real snapshot and compare CLIs preserve exact UTF-8 budget coverage", (t) => {
  const root = temporary(t), repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(repo, "greeting.txt"), "Салом 👋\n"); // 16 UTF-8 bytes, not nine UTF-16 units.
  fs.writeFileSync(path.join(repo, "zero.txt"), "");

  function capture(name, maxFileBytes, maxTotalBytes, expectedExit) {
    const config = path.join(root, name + "-config.json");
    const output = path.join(root, name + ".json");
    fs.writeFileSync(config, JSON.stringify({ maxFileBytes, maxTotalBytes, failOn: "none" }));
    const result = run(["snapshot", repo, "--config", config, "--output", output]);
    assert.equal(result.status, expectedExit, result.stderr);
    return { output, coverage: readSnapshot(output).report.coverage };
  }

  const exact = capture("exact", 16, 16, 0);
  assert.equal(exact.coverage.complete, true);
  assert.deepEqual(exact.coverage.issues, []);
  assert.equal(exact.coverage.counts.filesRead, 2);
  assert.equal(exact.coverage.counts.bytesRead, 16);

  for (const [name, perFile, total, code] of [
    ["per-file-short", 15, 16, "MAX_FILE_BYTES"],
    ["total-short", 16, 15, "MAX_TOTAL_BYTES"]
  ]) {
    const short = capture(name, perFile, total, 4);
    assert.equal(short.coverage.complete, false);
    assert.deepEqual(short.coverage.issues, [{ code, path: "greeting.txt" }]);
    assert.equal(short.coverage.counts.filesRead, 1);
    assert.equal(short.coverage.counts.failedReads, 1);
    assert.equal(short.coverage.counts.bytesRead, 0);
    assert.equal(short.coverage.policyFingerprint, exact.coverage.policyFingerprint);
    const result = run(["compare", exact.output, short.output, "--format", "json", "--fail-on", "none"]);
    assert.equal(result.status, 4, result.stderr);
    const comparison = JSON.parse(result.stdout);
    assert.equal(comparison.status, "incomplete");
    assert.deepEqual(comparison.reasons, ["AFTER_INCOMPLETE"]);
  }
});

test("real snapshot CLI charges repository configuration once but not external policy bytes", (t) => {
  const root = temporary(t), repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  const content = Buffer.from("ordinary source\n");
  fs.writeFileSync(path.join(repo, "source.txt"), content);

  const defaultConfig = path.join(repo, "veyrost.config.json");
  const repositoryBudget = 128;
  const embeddedPolicy = JSON.stringify({ maxFiles: 2, maxTotalBytes: repositoryBudget, failOn: "none" })
    .padEnd(repositoryBudget - content.length, " ");
  fs.writeFileSync(defaultConfig, embeddedPolicy);

  function capture(name, configArgs, { files, bytes }) {
    const output = path.join(root, name + ".json");
    const result = run(["snapshot", repo, "--output", output, ...configArgs]);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const { coverage } = readSnapshot(output).report;
    assert.equal(coverage.complete, true);
    assert.deepEqual(coverage.issues, []);
    assert.equal(coverage.limits.maxFiles, files);
    assert.equal(coverage.limits.maxTotalBytes, bytes);
    assert.equal(coverage.counts.filesDiscovered, files);
    assert.equal(coverage.counts.filesRead, files);
    assert.equal(coverage.counts.bytesRead, bytes);
    assert.equal(coverage.counts.failedReads, 0);
    return { output, fingerprint: coverage.policyFingerprint };
  }

  const before = capture("repository-config", [], { files: 2, bytes: repositoryBudget });

  // Switch policy sources without changing the repository's ordinary file.
  fs.unlinkSync(defaultConfig);
  const externalConfig = "outside-policy.json";
  fs.writeFileSync(path.join(root, externalConfig), JSON.stringify({
    maxFiles: 1,
    maxFileBytes: content.length,
    maxTotalBytes: content.length,
    failOn: "none"
  }));
  const after = capture("external-config", ["--config", path.join("..", externalConfig)],
    { files: 1, bytes: content.length });

  assert.equal(after.fingerprint, before.fingerprint);
  const result = run(["compare", before.output, after.output, "--format", "json", "--fail-on", "none"]);
  assert.equal(result.status, 0, result.stderr);
  const comparison = JSON.parse(result.stdout);
  assert.equal(comparison.status, "pass");
  assert.deepEqual(comparison.reasons, []);
});

test("real snapshot CLI preserves the issue overflow marker and incomplete gate", (t) => {
  const root = temporary(t), repo = path.join(root, "repo");
  const config = path.join(root, "config.json");
  fs.mkdirSync(repo);
  fs.writeFileSync(config, JSON.stringify({ maxIssues: 2, maxFileBytes: 2 }));
  fs.writeFileSync(path.join(repo, "small.txt"), "ok");

  function capture(name, expectedExit, failedReads, issues) {
    const output = path.join(root, name + ".json");
    const result = run(["snapshot", repo, "--config", config, "--output", output]);
    assert.equal(result.status, expectedExit, result.stderr || result.stdout);
    const { coverage } = readSnapshot(output).report;
    assert.equal(coverage.complete, expectedExit === 0);
    assert.equal(coverage.limits.maxIssues, 2);
    assert.equal(coverage.counts.failedReads, failedReads);
    assert.equal(coverage.counts.filesRead, 1);
    assert.deepEqual(coverage.issues, issues);
    return { output, coverage };
  }

  const baseline = capture("complete", 0, 0, []);
  fs.writeFileSync(path.join(repo, "first.txt"), "one");
  fs.writeFileSync(path.join(repo, "second.txt"), "two");
  const firstIssue = { code: "MAX_FILE_BYTES", path: "first.txt" };
  capture("at-cap", 4, 2, [firstIssue, { code: "MAX_FILE_BYTES", path: "second.txt" }]);

  fs.writeFileSync(path.join(repo, "third.txt"), "three");
  const overflow = capture("overflow", 4, 3, [firstIssue, { code: "MAX_ISSUES", path: "." }]);
  const comparison = run(["compare", baseline.output, overflow.output, "--format", "json", "--fail-on", "none"]);
  assert.equal(comparison.status, 4, comparison.stderr || comparison.stdout);
  const decision = JSON.parse(comparison.stdout);
  assert.equal(decision.status, "incomplete");
  assert.equal(decision.comparable, false);
  assert.deepEqual(decision.reasons, ["AFTER_INCOMPLETE"]);
  assert.deepEqual(decision.after.coverage, overflow.coverage);
});

for (const [limit, maxEntries, maxFiles, code, entriesAtOverflow] of [
  ["traversal", 3, 3, "MAX_ENTRIES", 3],
  ["file admission", 4, 2, "MAX_FILES", 4]
]) {
  test(`real snapshot and compare CLIs preserve the ${limit} boundary`, (t) => {
    const root = temporary(t), repo = path.join(root, "repo");
    const notes = path.join(repo, "notes");
    const config = path.join(root, "config.json");
    const names = ["a.txt", "b.txt", "c.txt"];
    fs.mkdirSync(notes, { recursive: true });
    fs.writeFileSync(config, JSON.stringify({ maxEntries, maxFiles }));
    for (const name of names.slice(0, 2)) fs.writeFileSync(path.join(notes, name), "note");

    function capture(label, status, entriesVisited) {
      const output = path.join(root, label + ".json");
      const command = run(["snapshot", repo, "--config", config, "--output", output]);
      assert.equal(command.status, status, command.stderr || command.stdout);
      const { coverage } = readSnapshot(output).report;
      assert.equal(coverage.complete, status === 0);
      assert.equal(coverage.limits.maxEntries, maxEntries);
      assert.equal(coverage.limits.maxFiles, maxFiles);
      assert.equal(coverage.counts.entriesVisited, entriesVisited);
      assert.equal(coverage.counts.directoriesVisited, 2);
      assert.equal(coverage.counts.filesDiscovered, 2);
      assert.equal(coverage.counts.filesRead, 2);
      assert.equal(coverage.counts.bytesRead, 8);
      assert.equal(coverage.counts.failedReads, 0);
      return { output, coverage };
    }

    const exact = capture("exact", 0, 3);
    assert.deepEqual(exact.coverage.issues, []);
    fs.writeFileSync(path.join(notes, names[2]), "note");
    const overflow = capture("one-extra", 4, entriesAtOverflow);
    assert.equal(overflow.coverage.policyFingerprint, exact.coverage.policyFingerprint);
    assert.equal(overflow.coverage.issues.length, 1);
    assert.equal(overflow.coverage.issues[0].code, code);
    // Which regular file is seen last is filesystem-dependent.
    const issuePaths = code === "MAX_ENTRIES" ? ["notes"] : names.map((name) => `notes/${name}`);
    assert.ok(issuePaths.includes(overflow.coverage.issues[0].path));

    const comparison = run(["compare", exact.output, overflow.output, "--format", "json", "--fail-on", "none"]);
    assert.equal(comparison.status, 4, comparison.stderr || comparison.stdout);
    const result = JSON.parse(comparison.stdout);
    assert.equal(result.comparable, false);
    assert.equal(result.status, "incomplete");
    assert.deepEqual(result.reasons, ["AFTER_INCOMPLETE"]);
    assert.deepEqual(result.after.coverage, overflow.coverage);
  });
}

test("real snapshot and compare CLIs preserve the directory budget boundary", (t) => {
  const root = temporary(t), repo = path.join(root, "repo");
  const notes = path.join(repo, "notes");
  const config = path.join(root, "config.json");
  const siblings = ["first", "second", "third"];
  const maxDirectories = 4; // Repository root, notes, and two empty siblings.
  for (const name of siblings.slice(0, 2)) fs.mkdirSync(path.join(notes, name), { recursive: true });
  fs.writeFileSync(config, JSON.stringify({ maxDirectories }));

  function capture(label, status, entriesVisited) {
    const output = path.join(root, label + ".json");
    const command = run(["snapshot", repo, "--config", config, "--output", output]);
    assert.equal(command.status, status, command.stderr || command.stdout);
    const { coverage } = readSnapshot(output).report;
    assert.equal(coverage.complete, status === 0);
    assert.equal(coverage.limits.maxDirectories, maxDirectories);
    assert.equal(coverage.counts.directoriesVisited, maxDirectories);
    assert.equal(coverage.counts.entriesVisited, entriesVisited);
    assert.equal(coverage.counts.filesDiscovered, 0);
    return { output, coverage };
  }

  const exact = capture("exact-directories", 0, 3);
  assert.deepEqual(exact.coverage.issues, []);
  fs.mkdirSync(path.join(notes, siblings[2]));
  const overflow = capture("one-extra-directory", 4, 4);
  assert.equal(overflow.coverage.policyFingerprint, exact.coverage.policyFingerprint);
  assert.equal(overflow.coverage.issues.length, 1);
  assert.equal(overflow.coverage.issues[0].code, "MAX_DIRECTORIES");
  // Enumeration order varies; the unvisited sibling need not be the newest.
  assert.ok(siblings.map((name) => `notes/${name}`).includes(overflow.coverage.issues[0].path));

  const comparison = run(["compare", exact.output, overflow.output, "--format", "json", "--fail-on", "none"]);
  assert.equal(comparison.status, 4, comparison.stderr || comparison.stdout);
  const result = JSON.parse(comparison.stdout);
  assert.equal(result.comparable, false);
  assert.equal(result.status, "incomplete");
  assert.deepEqual(result.reasons, ["AFTER_INCOMPLETE"]);
  assert.deepEqual(result.after.coverage, overflow.coverage);
});

test("real snapshot and compare CLIs keep siblings when the depth cap prunes a branch", (t) => {
  const root = temporary(t), repo = path.join(root, "repo");
  const notes = path.join(repo, "notes");
  const sibling = path.join(repo, "sibling");
  const config = path.join(root, "config.json");
  fs.mkdirSync(notes, { recursive: true });
  fs.mkdirSync(sibling);
  fs.writeFileSync(path.join(repo, "root.txt"), "root");
  fs.writeFileSync(path.join(notes, "outline.txt"), "outline");
  fs.writeFileSync(path.join(sibling, "kept.txt"), "kept");
  fs.writeFileSync(config, JSON.stringify({ maxDepth: 1 }));

  function capture(label, exit, { depth, directories, entries, files, bytes, issues }) {
    const output = path.join(root, label + ".json");
    const command = run(["snapshot", repo, "--config", config, "--output", output]);
    assert.equal(command.status, exit, command.stderr || command.stdout);
    const { coverage } = readSnapshot(output).report;
    assert.equal(coverage.complete, exit === 0);
    assert.equal(coverage.limits.maxDepth, depth);
    assert.equal(coverage.counts.directoriesVisited, directories);
    assert.equal(coverage.counts.entriesVisited, entries);
    assert.equal(coverage.counts.filesDiscovered, files);
    assert.equal(coverage.counts.filesRead, files);
    assert.equal(coverage.counts.bytesRead, bytes);
    assert.equal(coverage.counts.failedReads, 0);
    assert.deepEqual(coverage.issues, issues);
    return { output, coverage };
  }

  const boundary = { depth: 1, directories: 3, entries: 5, files: 3, bytes: 15, issues: [] };
  const exact = capture("exact-depth", 0, boundary);
  const deeper = path.join(notes, "drafts");
  fs.mkdirSync(deeper);
  fs.writeFileSync(path.join(deeper, "draft.txt"), "draft");
  const pruned = capture("pruned-branch", 4, {
    ...boundary, entries: 6, issues: [{ code: "MAX_DEPTH", path: "notes/drafts" }]
  });
  assert.equal(pruned.coverage.policyFingerprint, exact.coverage.policyFingerprint);

  const comparison = run(["compare", exact.output, pruned.output, "--format", "json", "--fail-on", "none"]);
  assert.equal(comparison.status, 4, comparison.stderr || comparison.stdout);
  const result = JSON.parse(comparison.stdout);
  assert.equal(result.comparable, false);
  assert.equal(result.status, "incomplete");
  assert.deepEqual(result.reasons, ["AFTER_INCOMPLETE"]);
  assert.deepEqual(result.after.coverage, pruned.coverage);

  fs.writeFileSync(config, JSON.stringify({ maxDepth: 2 }));
  capture("expanded-depth", 0, { depth: 2, directories: 4, entries: 7, files: 4, bytes: 20, issues: [] });
});

test("real snapshot and compare CLIs distinguish unsupported formats from explicit exclusions", (t) => {
  const root = temporary(t), repo = path.join(root, "repo");
  const config = path.join(root, "config.json");
  const note = Buffer.from("ordinary note\n");
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(repo, "note.txt"), note);
  fs.writeFileSync(config, JSON.stringify({
    ignorePatterns: ["draft.txt"],
    maxEntries: 3,
    maxFiles: 2,
    maxTotalBytes: note.length
  }));

  function capture(label, { entries, files, excluded, unsupported }) {
    const output = path.join(root, label + ".json");
    const command = run(["snapshot", repo, "--config", config, "--output", output]);
    assert.equal(command.status, 0, command.stderr || command.stdout);
    const { coverage } = readSnapshot(output).report;
    assert.equal(coverage.complete, true);
    assert.deepEqual(coverage.issues, []);
    assert.equal(coverage.counts.entriesVisited, entries);
    assert.equal(coverage.counts.filesDiscovered, files);
    assert.equal(coverage.counts.excludedEntries, excluded);
    assert.equal(coverage.counts.unsupportedFiles, unsupported);
    assert.equal(coverage.counts.filesRead, 1);
    assert.equal(coverage.counts.bytesRead, note.length);
    assert.equal(coverage.counts.binaryFiles, 0);
    assert.equal(coverage.counts.failedReads, 0);
    return { output, coverage };
  }

  const before = capture("before", { entries: 1, files: 1, excluded: 0, unsupported: 0 });
  fs.writeFileSync(path.join(repo, "draft.txt"), "optional draft\n");
  fs.writeFileSync(path.join(repo, "palette.bin"), Buffer.from([0x20, 0x60, 0xb0]));
  const after = capture("after", { entries: 3, files: 2, excluded: 1, unsupported: 1 });
  assert.equal(after.coverage.policyFingerprint, before.coverage.policyFingerprint);

  const comparison = run(["compare", before.output, after.output, "--format", "json"]);
  assert.equal(comparison.status, 0, comparison.stderr || comparison.stdout);
  const result = JSON.parse(comparison.stdout);
  assert.equal(result.comparable, true);
  assert.equal(result.status, "pass");
  assert.deepEqual(result.reasons, []);
  assert.deepEqual(result.before.coverage, before.coverage);
  assert.deepEqual(result.after.coverage, after.coverage);
});

test("real CLI blocks source outputs before scanning and refuses malformed artifact gates", (t) => {
  const root=temporary(t), source=path.join(root,"source.js");
  fs.writeFileSync(source,"original");
  assert.equal(run(["snapshot",root,"--output",source]).status,2);
  assert.equal(fs.readFileSync(source,"utf8"),"original");
  assert.equal(run(["snapshot",root,"--output",path.join(root,"new.json")]).status,2);
  assert.equal(fs.existsSync(path.join(root,"new.json")),false);
  const bad=path.join(root,"bad.json"); fs.writeFileSync(bad,"not-json");
  assert.equal(run(["compare",bad,bad,"--fail-on","none"]).status,2);
});

test("safe writer publishes new files and refuses overwrite, links, missing parents and target-root outputs", (t) => {
  const root=temporary(t), repository=path.join(root,"repo"), output=path.join(root,"output.txt");
  fs.mkdirSync(repository);
  writeOutput(output,"first");
  assert.equal(fs.readFileSync(output,"utf8"),"first");
  assert.throws(() => writeOutput(output,"second"),/already exists/);
  assert.equal(fs.readFileSync(output,"utf8"),"first");
  assert.throws(() => writeOutput(path.join(root,"missing","x"),"x"),/directory is unavailable/);
  assert.throws(() => writeOutput(path.join(repository,"result.json"),"x",{forbiddenRoots:[repository]}),/outside/);
  const link=path.join(root,"link.txt"); fs.symlinkSync(output,link,"file");
  assert.throws(() => writeOutput(link,"secret"),/already exists/);
  const directoryLink=path.join(root,"linked"); fs.symlinkSync(repository,directoryLink,"dir");
  assert.throws(() => writeOutput(path.join(directoryLink,"x"),"x"),/without symbolic links/);
  assert.equal(fs.readFileSync(output,"utf8"),"first");
  assert.ok(fs.readdirSync(root).every((name) => !name.startsWith(".veyrost-")));
});

test("a concurrent destination creator cannot be overwritten during atomic publish", (t) => {
  const root=temporary(t), target=path.join(root,"race.txt"), original=fs.linkSync;
  fs.linkSync=(from,to) => { fs.writeFileSync(to,"concurrent creator",{flag:"wx"}); return original(from,to); };
  try { assert.throws(() => writeOutput(target,"must not replace"),/already exists/); }
  finally { fs.linkSync=original; }
  assert.equal(fs.readFileSync(target,"utf8"),"concurrent creator");
  assert.deepEqual(fs.readdirSync(root),["race.txt"]);
});

test("comparison renderers show provisional state and escape hostile filenames", () => {
  const malicious="src/[open](url)|<script>alert(1)</script>.js";
  const result=compareSnapshots(snapshot(),snapshot([finding("x",{file:malicious})],{complete:false}));
  const html=renderComparison(result,"html"), markdown=renderComparison(result,"markdown"), terminal=renderComparison(result);
  assert.match(html,/INCOMPLETE/);
  assert.ok(!html.includes("<script>"));
  assert.match(html,/&lt;script&gt;/);
  assert.ok(markdown.includes("\\[open\\]\\(url\\)\\|&lt;script&gt;"));
  assert.match(terminal,/PROVISIONAL/);
  assert.equal(JSON.parse(renderComparison(result,"json")).counts.resolved,0);
  assert.throws(() => renderComparison(result,"pdf"),/Unsupported/);
});

test("all legacy visual reports disclose incomplete coverage and escape untrusted fields", () => {
  const source=report([finding()],{complete:false});
  source.findings[0].title="<img src=x onerror=alert(1)>";
  source.findings[0].location.file="a\u001b[2J\n[link](url)|<script>.js";
  source.findings[0].recommendation="x\u001b[31m";
  for(const text of [formatTerminal(source),renderMarkdown(source),renderHtml(source),renderSvg(source),renderBadge(100,"A",source.coverage)]) {
    assert.match(text,/INCOMPLETE/);
    assert.ok(!text.includes("\u001b"));
  }
  assert.ok(!renderHtml(source).includes("<img src=x"));
  assert.ok(renderMarkdown(source).includes("\\[link\\]\\(url\\)\\|"));
  assert.equal(summarizeReport(source).status,"incomplete");
  assert.match(safeTerminal("\u202e\u001b"),/\\u202e\\u001b/);
});

test("full SVG score covers the actual circle circumference and missing coverage is unknown", () => {
  const source=report();
  const svg=renderSvg(source);
  const circumference=2*Math.PI*112;
  assert.ok(svg.includes('stroke-dasharray="'+circumference+" "+circumference+'"'));
  delete source.coverage;
  assert.match(renderSvg(source),/UNKNOWN COVERAGE/);
  assert.equal(summarizeReport(source).status,"incomplete");
});

test("review CLI executes through the symlink used by installed npm binaries", (t) => {
  const root=temporary(t), link=path.join(root,"veyrost-review");
  fs.symlinkSync(cli,link,"file");
  const result=spawnSync(process.execPath,[link,"--help"],{encoding:"utf8",timeout:10000});
  assert.equal(result.error,undefined);
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/snapshot \[DIRECTORY\]/);
  assert.match(result.stdout,/compare BEFORE/);
});

test("legacy CLI rejects malformed configuration without echoing source excerpts", (t) => {
  const root=temporary(t);
  const marker="private-config-content-do-not-print";
  fs.writeFileSync(path.join(root,"veyrost.config.json"),'{"broken": '+marker);
  const legacy=fileURLToPath(new URL("../src/cli.js",import.meta.url));
  const result=spawnSync(process.execPath,[legacy,root],{encoding:"utf8",timeout:10000});
  assert.equal(result.error,undefined);
  assert.equal(result.status,2,result.stderr);
  assert.equal(result.stderr,"VEYROST-DEVKIT: Configuration is not valid JSON.\n");
  assert.ok(!result.stderr.includes(marker));
});

test("SVG animation settles after two pulses and stays static with reduced motion", () => {
  const svg=renderSvg(report());
  assert.ok(!svg.includes("<animate"));
  assert.match(svg,/prefers-reduced-motion:no-preference/);
  assert.match(svg,/\.pulse\{animation:pulse 2\.2s ease-in-out 2\}/);
  assert.doesNotMatch(svg,/infinite/);
  assert.match(svg,/prefers-reduced-motion:reduce/);
  assert.match(svg,/\.score-arc,\.pulse\{animation:none\}/);
});

test("an oversized rendered artifact is rejected before creating any output file", (t) => {
  const root=temporary(t), target=path.join(root,"too-large.txt");
  assert.throws(() => writeOutput(target,"x".repeat(64*1024*1024+1)),/64 MiB/);
  assert.deepEqual(fs.readdirSync(root),[]);
});
