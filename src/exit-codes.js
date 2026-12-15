export const EXIT_CODES = Object.freeze({ OK: 0, FINDINGS: 1, USAGE: 2, INTERNAL: 3, INCOMPLETE: 4 });
const rank = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
export function getExitCode(report, strict = false, failOn = "high") {
  if (!report) return EXIT_CODES.INTERNAL;
  if (report.schemaVersion !== 2 || report.coverage?.complete !== true ||
      !Array.isArray(report.coverage.issues) || report.coverage.issues.length > 0) return EXIT_CODES.INCOMPLETE;
  if (failOn === "none" && !strict) return EXIT_CODES.OK;
  const threshold = strict ? "low" : failOn;
  const blocking = report.findings.some((finding) => rank[finding.severity] <= rank[threshold]);
  return blocking || strict && report.summary.score < 80 ? EXIT_CODES.FINDINGS : EXIT_CODES.OK;
}
