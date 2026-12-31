import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

export const SNAPSHOT_KIND = "veyrost-review-snapshot";
export const MAX_SNAPSHOT_BYTES = 32 * 1024 * 1024;
export const MAX_SNAPSHOT_FINDINGS = 10000;
const HEX = /^[a-f0-9]{64}$/;
const SEVERITIES = ["critical", "high", "medium", "low", "info"];
const LIMIT_CAPS = Object.freeze({
  maxFiles:100000, maxFileBytes:16777216, maxTotalBytes:134217728,
  maxDirectories:50000, maxEntries:500000, maxDepth:128,
  maxFindings:10000, maxIssues:2000, maxConfigBytes:65536
});
const COUNT_KEYS = ["entriesVisited","directoriesVisited","filesDiscovered","filesRead","bytesRead",
  "excludedEntries","symlinksSkipped","unsupportedFiles","binaryFiles","failedReads","findings"];

// Presentation is an audited catalog, never copied from repository source or an external report.
const CATALOG = Object.freeze({
  DOC001:["README missing","The repository has no README.md.","Add a README explaining the project, installation and usage."],
  DOC002:["README is very short","The README has fewer than 35 words.","Add meaningful project context and practical usage instructions."],
  DOC003:["README section missing","An installation, usage or license section is missing.","Include installation, usage and license sections in the README."],
  DOC010:["Contribution guide missing","CONTRIBUTING.md was not found.","Document setup, tests and contribution expectations."],
  DOC020:["Changelog missing","CHANGELOG.md was not found.","Document notable changes in CHANGELOG.md."],
  META001:["License missing","No license file was found.","Choose a license matching the intended reuse."],
  META002:["License needs review","The built-in checks could not identify the license.","Verify that the license text is complete and clearly identifies its terms."],
  META003:[".gitignore missing","The repository has no .gitignore file.","Add ignore rules for generated and local files."],
  META004:["Ignore rule missing","A common dependency, coverage or environment ignore rule is missing.","Review .env, node_modules and coverage ignore entries."],
  PKG001:["Package metadata unavailable","No valid package.json was detected.","For Node.js projects, add valid package metadata and useful scripts."],
  PKG002:["Package name missing","package.json has no name field.","Add a stable package name."],
  PKG003:["Package description missing","package.json has no description field.","Add a one-line package description."],
  PKG004:["Test script missing","No npm test script is defined.","Add a repeatable automated test command."],
  PKG005:["Node engine not declared","Supported Node.js versions are not declared.","Declare the supported Node.js version range."],
  TEST001:["Test files not found","No conventional automated test files were detected.","Add tests for core behavior, edge cases and failure paths."],
  TEST002:["Test command missing","package.json does not define scripts.test.","Provide one documented command for running tests."],
  CI001:["CI workflow missing","No GitHub Actions workflow was found.","Add a workflow that runs tests on pushes and pull requests."],
  CI002:["Workflow has no jobs block","A workflow file does not contain a jobs block.","Define at least one job with explicit steps."],
  CI003:["Workflow triggers unclear","A common workflow trigger was not detected.","Declare the events that should run CI."],
  SEC010:["Security policy missing","No SECURITY.md policy was found.","Explain how to report vulnerabilities privately."],
  SECRET001:["Private key header","A private key header pattern was detected; review locally.","Revoke and rotate any real exposed credential. Do not commit secrets."],
  SECRET002:["GitHub token pattern","A GitHub token pattern was detected; review locally.","Revoke and rotate any real exposed credential. Do not commit secrets."],
  SECRET003:["AWS access key pattern","An AWS access key pattern was detected; review locally.","Revoke and rotate any real exposed credential. Do not commit secrets."]
});

export class SnapshotError extends Error {
  constructor(message) { super(message); this.name = "SnapshotError"; }
}
function invalid(detail) { throw new SnapshotError("Invalid snapshot: " + detail + "."); }
function object(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) invalid(name + " must be an object");
}
function keys(value, expected, name) {
  object(value, name);
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (actual.length !== wanted.length || actual.some((key, index) => key !== wanted[index])) invalid(name + " has missing or unsupported fields");
}
function integer(value, min, max, name) {
  if (!Number.isSafeInteger(value) || value < min || value > max) invalid(name + " is outside its integer bounds");
}
function bool(value, name) { if (typeof value !== "boolean") invalid(name + " must be boolean"); }
function fingerprint(value, name) {
  if (typeof value !== "string" || !HEX.test(value)) invalid(name + " must be a SHA-256 hex value");
}
export function isPortablePath(value, allowRoot = false) {
  if (allowRoot && value === ".") return true;
  return typeof value === "string" && value.length > 0 && value.length <= 4096 &&
    !/^[\/\\]/.test(value) && !/[\\:\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value) &&
    value.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}
function validateCoverage(coverage) {
  keys(coverage, ["complete","limits","counts","issues","policyFingerprint"], "coverage");
  bool(coverage.complete, "coverage.complete");
  fingerprint(coverage.policyFingerprint, "coverage.policyFingerprint");
  keys(coverage.limits, Object.keys(LIMIT_CAPS), "coverage.limits");
  for (const [key, maximum] of Object.entries(LIMIT_CAPS)) {
    integer(coverage.limits[key], key === "maxDepth" ? 0 : 1, maximum, "coverage.limits." + key);
  }
  if (coverage.limits.maxConfigBytes !== 65536) invalid("the config byte limit is unsupported");
  keys(coverage.counts, COUNT_KEYS, "coverage.counts");
  for (const key of COUNT_KEYS) integer(coverage.counts[key], 0, 134217728, "coverage.counts." + key);
  const c = coverage.counts;
  const l = coverage.limits;
  for (const [count, limit] of [["entriesVisited","maxEntries"],["directoriesVisited","maxDirectories"],
    ["filesDiscovered","maxFiles"],["bytesRead","maxTotalBytes"],["findings","maxFindings"]]) {
    if (c[count] > l[limit]) invalid("coverage counters exceed declared limits");
  }
  // Each admitted regular file is either selected text or unsupported.
  // A selected file can fail after I/O completes, but an unsupported file
  // is never read as selected text. Partial captures may have unread files.
  if (c.filesRead + c.unsupportedFiles > c.filesDiscovered ||
      c.binaryFiles > c.filesDiscovered || c.failedReads > c.filesDiscovered ||
      c.excludedEntries > c.entriesVisited || c.symlinksSkipped > c.entriesVisited || c.unsupportedFiles > c.entriesVisited) {
    invalid("coverage counters are inconsistent");
  }
  if (!Array.isArray(coverage.issues) || coverage.issues.length > l.maxIssues) invalid("coverage issues exceed declared limits");
  for (const issue of coverage.issues) {
    keys(issue, ["code","path"], "coverage issue");
    if (typeof issue.code !== "string" || !/^[A-Z][A-Z0-9_]{0,47}$/.test(issue.code)) invalid("coverage issue code");
    if (!isPortablePath(issue.path, true)) invalid("coverage issue path");
  }
  if (coverage.complete !== (coverage.issues.length === 0) || (coverage.complete &&
      (c.failedReads || c.binaryFiles || c.filesRead + c.unsupportedFiles !== c.filesDiscovered))) {
    invalid("coverage completeness is inconsistent");
  }
}
function validateFinding(finding) {
  keys(finding, ["ruleId","title","message","severity","location","recommendation","fingerprint"], "finding");
  if (typeof finding.ruleId !== "string" || !Object.hasOwn(CATALOG, finding.ruleId)) invalid("finding rule is unsupported");
  const [title, message, recommendation] = CATALOG[finding.ruleId];
  if (finding.title !== title || finding.message !== message || finding.recommendation !== recommendation) {
    invalid("finding presentation must use the content-free rule catalog");
  }
  if (!SEVERITIES.includes(finding.severity)) invalid("finding severity");
  fingerprint(finding.fingerprint, "finding fingerprint");
  if (finding.location !== null) {
    keys(finding.location, ["file","line"], "finding location");
    if (!isPortablePath(finding.location.file)) invalid("finding path");
    if (finding.location.line !== null) integer(finding.location.line, 1, 16777217, "finding line");
  }
}
function validateReport(report) {
  keys(report, ["schemaVersion","tool","version","generatedAt","summary","checks","findings","coverage"], "report");
  if (report.schemaVersion !== 2 || report.tool !== "VEYROST-DEVKIT") invalid("report schema or tool is unsupported");
  if (typeof report.version !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}(?:[-+][A-Za-z0-9.-]{1,32})?$/.test(report.version)) invalid("tool version");
  if (typeof report.generatedAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(report.generatedAt) ||
      !Number.isFinite(Date.parse(report.generatedAt)) ||
      new Date(report.generatedAt).toISOString() !== report.generatedAt.replace(/Z$/, report.generatedAt.includes(".") ? "Z" : ".000Z")) invalid("generation timestamp");
  keys(report.summary, ["score","grade","filesScanned","checksPassed","checksTotal","findings","severity"], "summary");
  const summary = report.summary;
  integer(summary.score, 0, 100, "score");
  const expectedGrade = summary.score >= 90 ? "A" : summary.score >= 80 ? "B" : summary.score >= 70 ? "C" : summary.score >= 60 ? "D" : "F";
  if (summary.grade !== expectedGrade) invalid("score grade is inconsistent");
  for (const key of ["filesScanned","checksPassed","checksTotal","findings"]) integer(summary[key], 0, 100000, "summary." + key);
  keys(summary.severity, SEVERITIES, "severity counts");
  for (const key of SEVERITIES) integer(summary.severity[key], 0, MAX_SNAPSHOT_FINDINGS, "severity count");
  if (!Array.isArray(report.checks) || report.checks.length < 1 || report.checks.length > 128) invalid("check count");
  const ids = new Set();
  let earned = 0, possible = 0, passed = 0;
  for (const check of report.checks) {
    keys(check, ["id","passed","points","possible"], "check");
    if (typeof check.id !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(check.id) || ids.has(check.id)) invalid("check identity");
    ids.add(check.id);
    bool(check.passed, "check.passed");
    integer(check.possible, 1, 1000, "check.possible");
    integer(check.points, 0, check.possible, "check.points");
    if (check.passed && check.points !== check.possible) invalid("passing check points");
    earned += check.points; possible += check.possible; passed += Number(check.passed);
  }
  if (summary.score !== Math.round(earned / possible * 100) || summary.checksTotal !== report.checks.length || summary.checksPassed !== passed) {
    invalid("score or check totals are inconsistent");
  }
  if (!Array.isArray(report.findings) || report.findings.length > MAX_SNAPSHOT_FINDINGS) invalid("finding count");
  const severityCounts = Object.fromEntries(SEVERITIES.map((severity) => [severity, 0]));
  for (const finding of report.findings) { validateFinding(finding); severityCounts[finding.severity] += 1; }
  if (summary.findings !== report.findings.length || SEVERITIES.some((key) => severityCounts[key] !== summary.severity[key])) invalid("finding totals are inconsistent");
  validateCoverage(report.coverage);
  if (report.coverage.counts.findings !== report.findings.length || summary.filesScanned !== report.coverage.counts.filesDiscovered) {
    invalid("report and coverage totals disagree");
  }
}
function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
function digestBody(value) {
  return createHash("sha256").update(canonical({kind:value.kind,schemaVersion:value.schemaVersion,report:value.report}), "utf8").digest("hex");
}
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;

/** Project a schema-2 engine report into portable, content-free evidence. */
export function createSnapshot(source) {
  if (!source || source.schemaVersion !== 2) invalid("schema-2 coverage is required; rescan with the current tool");
  if (!Array.isArray(source.findings) || source.findings.length > MAX_SNAPSHOT_FINDINGS ||
      !Array.isArray(source.checks) || source.checks.length > 128) invalid("report exceeds artifact bounds");
  validateCoverage(source.coverage);
  const findings = source.findings.map((finding) => {
    if (!finding || !Object.hasOwn(CATALOG, finding.ruleId)) invalid("finding rule is unsupported");
    const [title, message, recommendation] = CATALOG[finding.ruleId];
    return { ruleId:finding.ruleId, title, message, severity:finding.severity,
      location:finding.location === null ? null : {file:finding.location?.file,line:finding.location?.line ?? null},
      recommendation, fingerprint:finding.fingerprint };
  }).sort((a, b) => order(a.fingerprint, b.fingerprint) || order(a.severity, b.severity) ||
    order(a.location?.file || "", b.location?.file || "") || ((a.location?.line || 0) - (b.location?.line || 0)));
  const summary = Object.fromEntries(["score","grade","filesScanned","checksPassed","checksTotal","findings"].map((key) => [key, source.summary?.[key]]));
  summary.severity = Object.fromEntries(SEVERITIES.map((key) => [key, source.summary?.severity?.[key]]));
  const report = {
    schemaVersion:2, tool:source.tool, version:source.version, generatedAt:source.generatedAt, summary,
    checks:source.checks.map(({id,passed,points,possible}) => ({id,passed,points,possible})).sort((a,b) => order(a.id,b.id)),
    findings,
    coverage:{complete:source.coverage.complete,limits:{...source.coverage.limits},counts:{...source.coverage.counts},
      issues:source.coverage.issues.map(({code,path:relative}) => ({code,path:relative})),
      policyFingerprint:source.coverage.policyFingerprint}
  };
  validateReport(report);
  const result = {kind:SNAPSHOT_KIND,schemaVersion:1,report};
  result.digest = {algorithm:"sha256",value:digestBody(result)};
  return result;
}

/** The digest checks integrity, not authenticity or the truth of reported coverage. */
export function validateSnapshot(snapshot) {
  keys(snapshot, ["kind","schemaVersion","report","digest"], "envelope");
  if (snapshot.kind !== SNAPSHOT_KIND || snapshot.schemaVersion !== 1) invalid("snapshot schema is unsupported");
  validateReport(snapshot.report);
  keys(snapshot.digest, ["algorithm","value"], "digest");
  if (snapshot.digest.algorithm !== "sha256") invalid("digest algorithm");
  fingerprint(snapshot.digest.value, "digest");
  if (snapshot.digest.value !== digestBody(snapshot)) invalid("digest does not match the evidence");
  return snapshot;
}
export function serializeSnapshot(snapshot) {
  validateSnapshot(snapshot);
  const output = JSON.stringify(snapshot, null, 2) + "\n";
  if (Buffer.byteLength(output, "utf8") > MAX_SNAPSHOT_BYTES) invalid("artifact exceeds 32 MiB; reduce the scan scope explicitly");
  return output;
}
function sameFile(a,b) { return a.dev === b.dev && a.ino === b.ino; }

/** Bound reads even if the file grows; reject devices, FIFOs, symlinks and replacements. */
export function readSnapshot(filename) {
  let descriptor = null;
  try {
    const absolute = path.resolve(filename);
    let beforePath;
    try { beforePath = fs.lstatSync(absolute); }
    catch (error) {
      // Describe only the initial path lookup; later failures may be races.
      // Never expose the OS message, path or other local input.
      switch (error?.code) {
        case "ENOENT": invalid("input path was not found; check that the snapshot exists"); break;
        case "ENOTDIR": invalid("a component of the input path is not a directory"); break;
        case "EACCES":
        case "EPERM": invalid("input path access was denied; check read permissions"); break;
        case "ENAMETOOLONG": invalid("input path is too long; use a shorter path"); break;
        case "ELOOP": invalid("input path contains a symbolic-link loop; choose a path without a loop"); break;
        default: throw error;
      }
    }
    if (!beforePath.isFile() || beforePath.isSymbolicLink()) invalid("input must be a regular file, not a symbolic link");
    try {
      descriptor = fs.openSync(absolute, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
    } catch (error) {
      if (error?.code === "EMFILE" || error?.code === "ENFILE") {
        invalid("no available file handles for input; close unused applications or files and retry");
      }
      throw error;
    }
    const before = fs.fstatSync(descriptor);
    if (!before.isFile() || !sameFile(before, beforePath)) invalid("input changed while opening");
    if (before.size < 2 || before.size > MAX_SNAPSHOT_BYTES) invalid("input size must be between 2 bytes and 32 MiB");
    const bytes = Buffer.alloc(before.size + 1);
    let used = 0;
    while (used < bytes.length) {
      const count = fs.readSync(descriptor, bytes, used, bytes.length - used, null);
      if (!count) break;
      used += count;
    }
    const after = fs.fstatSync(descriptor);
    const afterPath = fs.lstatSync(absolute);
    if (used !== before.size || !sameFile(before, after) || !sameFile(before, afterPath) || !afterPath.isFile() ||
        before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ctimeMs !== after.ctimeMs) invalid("input changed during the read");
    let decoded, parsed;
    try { decoded = new TextDecoder("utf-8", {fatal:true}).decode(bytes.subarray(0, used)); }
    catch { invalid("input is not valid UTF-8"); }
    try { parsed = JSON.parse(decoded); } catch { invalid("input is not valid JSON"); }
    const snapshot = validateSnapshot(parsed);
    // A failed close may already have released the descriptor. Do not retry.
    const completedDescriptor = descriptor;
    descriptor = null;
    try { fs.closeSync(completedDescriptor); } catch { invalid("input could not be closed safely"); }
    return snapshot;
  } catch (error) {
    if (error instanceof SnapshotError) throw error;
    if (error?.code === "ESTALE") invalid("input storage reported a stale file handle; restore access to the intended snapshot and retry");
    if (error?.code === "EIO") invalid("input storage reported an I/O error; check storage health and restore access to the intended snapshot before retrying");
    if (error?.code === "ETIMEDOUT") invalid("input storage did not respond in time; restore access to the intended snapshot before retrying");
    if (error?.code === "ENOTCONN") invalid("input storage is disconnected; restore access to the intended snapshot before retrying");
    throw new SnapshotError("Invalid snapshot: input could not be read safely.");
  } finally {
    if (descriptor !== null) {
      try { fs.closeSync(descriptor); } catch { /* Preserve the original input diagnosis. */ }
    }
  }
}
