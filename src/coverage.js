import { createHash } from "node:crypto";
import {
  DEFAULT_LIMITS, MAX_CONFIG_BYTES, MAX_PATH_LENGTH, MAX_IGNORE_STEPS,
  SCAN_POLICY_VERSION, RULE_POLICY_VERSION, TEXT_EXTENSIONS, DEFAULT_EXCLUDED_DIRS
} from "./constants.js";

export function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
export function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}
export function isPortablePath(value) {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_PATH_LENGTH &&
    !value.startsWith("/") && !/[\\:\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value) &&
    value.split("/").every((part) => part && part !== "." && part !== "..");
}
export function policyFingerprint(config, ignoreRules = []) {
  return digest(canonicalJson({
    scanner: SCAN_POLICY_VERSION, rules: RULE_POLICY_VERSION,
    excludedDirectories: [...new Set([...DEFAULT_EXCLUDED_DIRS, ...config.excludedDirectories])].sort(),
    ignoreRules, textExtensions: TEXT_EXTENSIONS,
    textNames: ["README", "LICENSE", "LICENCE", ".gitignore", ".env", ".env.*"],
    symlinks: "exclude", encoding: "strict-utf8-no-nul", rootIgnoreOnly: true, ignoreMatcher: "bounded-glob-v1",
    maxPathLength: MAX_PATH_LENGTH, maxIgnoreSteps: MAX_IGNORE_STEPS,
    maxConfigBytes: MAX_CONFIG_BYTES
  }));
}
export function createCoverage(config) {
  return {
    complete: true,
    limits: { ...Object.fromEntries(Object.keys(DEFAULT_LIMITS).map((name) => [name, config[name]])), maxConfigBytes: MAX_CONFIG_BYTES },
    counts: {
      entriesVisited: 0, directoriesVisited: 0, filesDiscovered: 0,
      filesRead: 0, bytesRead: 0, excludedEntries: 0, symlinksSkipped: 0,
      unsupportedFiles: 0, binaryFiles: 0, failedReads: 0, findings: 0
    },
    issues: [], policyFingerprint: policyFingerprint(config)
  };
}
export function addCoverageIssue(coverage, code, file = ".") {
  const issue = { code, path: file === "." || isPortablePath(file) ? file : "." };
  coverage.complete = false;
  if (coverage.issues.some((old) => old.code === issue.code && old.path === issue.path)) return;
  if (coverage.issues.length < coverage.limits.maxIssues) coverage.issues.push(issue);
  else coverage.issues[coverage.limits.maxIssues - 1] = { code: "MAX_ISSUES", path: "." };
}
