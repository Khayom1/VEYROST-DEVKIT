import { createFinding } from "../findings.js";

export function checkChangelog(scan) {
  const findings = [];
  if (!scan.hasChangelog) {
    findings.push(createFinding({
      ruleId: "DOC020",
      title: "Changelog missing",
      severity: "info",
      message: "CHANGELOG.md was not found.",
      recommendation: "Add a CHANGELOG.md to document notable changes for users and contributors."
    }));
  }
  const passed = findings.length === 0;
  return {
    id: "changelog",
    passed,
    points: passed ? 5 : 0,
    possible: 5,
    findings
  };
}
