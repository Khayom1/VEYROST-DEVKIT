import path from "node:path";
import { TOOL_NAME, TOOL_VERSION } from "./constants.js";
import { inspectRepository } from "./scanner.js";
import { runRules } from "./rules/index.js";
import { countBySeverity, deduplicateFindings } from "./findings.js";
import { addCoverageIssue } from "./coverage.js";
import { getScoreGrade } from "./score-explain.js";

export function analyzeRepository(root, config = {}) {
  const absolute = path.resolve(root);
  const scan = inspectRepository(absolute, config);
  const readText = scan.readText;
  scan.readmeContent = readText("README.md") || readText("readme.md");
  const licenseFiles = scan.files.filter((file) => /^licen[cs]e(?:\.|$)/i.test(file.split("/").pop()));
  const markers = ["mit license", "apache license", "gnu general public license", "bsd 2-clause", "bsd 3-clause", "mozilla public license", "isc license"];
  scan.licenseContent = "";
  for (const file of licenseFiles) {
    const content = readText(file);
    if (!scan.licenseContent) scan.licenseContent = content;
    const lower = content.toLowerCase();
    if (markers.some((marker) => lower.includes(marker))) { scan.licenseContent = content; break; }
  }
  scan.gitignoreContent = readText(".gitignore");
  const checks = runRules(scan);
  const all = deduplicateFindings(checks.flatMap((check) => check.findings));
  // Credential allocations stop at maxFindings. Legacy hygiene intermediate
  // arrays are bounded by admitted files (at most two workflow findings/file).
  // The retained report and each nested check share the same final cap.
  const cap = scan.coverage.limits.maxFindings;
  if (all.length > cap) addCoverageIssue(scan.coverage, "MAX_FINDINGS", ".");
  const severityRank = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  const findings = all.length <= cap ? all : all.map((finding, index) => ({ finding, index }))
    .sort((a, b) => severityRank[a.finding.severity] - severityRank[b.finding.severity] || a.index - b.index)
    .slice(0, cap).map(({ finding }) => finding);
  const retained = new Set(findings);
  for (const check of checks) check.findings = check.findings.filter((finding) => retained.has(finding));
  scan.coverage.counts.findings = findings.length;
  const score = checks.reduce((sum, check) => sum + check.points, 0);
  const possible = checks.reduce((sum, check) => sum + check.possible, 0);
  const percentage = possible ? Math.round(score / possible * 100) : 0;
  const grade = getScoreGrade(percentage);
  return {
    tool: TOOL_NAME, version: TOOL_VERSION, schemaVersion: 2,
    generatedAt: new Date().toISOString(), repository: absolute,
    coverage: scan.coverage,
    summary: {
      score: percentage, grade: grade.grade, label: grade.label, filesScanned: scan.fileCount,
      checksPassed: checks.filter((check) => check.passed).length,
      checksTotal: checks.length, findings: findings.length, severity: countBySeverity(findings)
    },
    checks, findings
  };
}
