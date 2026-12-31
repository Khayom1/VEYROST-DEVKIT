import { isRecordedGrade } from "./score-explain.js";
import { safeMarkdown as e, coverageNotice, coverageStatus, coverageCount, reportEnumeratedCount, reportReadCount, reportPassedCount, inconsistentSeverityCounts, findingListUnavailable, isRecordedFindingSlot, checkListUnavailable, isRecordedCheckSlot, recordedCheckEvidence, markdownCheckLabel, coverageIssueLimitNotice } from "./review-render.js";
function captureTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return "not available";
  const parsed = Date.parse(value);
  const canonical = Number.isFinite(parsed) && new Date(parsed).toISOString();
  return canonical === value || canonical === value.replace(/Z$/, ".000Z") ? canonical : "not available";
}
export function renderMarkdown(report) {
  const s = report.summary;
  const unavailableFindings = findingListUnavailable(report);
  const unavailableChecks = checkListUnavailable(report);
  const recordedChecks = Array.isArray(report.checks) ? report.checks : [];
  const incompleteCheckDetails = unavailableChecks || Array.from(recordedChecks).some(check => !isRecordedCheckSlot(check));
  const recordedFindings = Array.isArray(report.findings) ? report.findings : [];
  const status = coverageStatus(report);
  const provisional = status !== "COMPLETE";
  const issueList = report.coverage?.issues;
  const recordedIssues = Array.isArray(issueList) ? issueList.filter(issue =>
    issue && typeof issue === "object" && typeof issue.code === "string" &&
      typeof issue.path === "string") : [];
  const issueListAvailable = Array.isArray(issueList) && recordedIssues.length === issueList.length;
  const sectionNotice = provisional ? [
    "> Coverage " + (status === "UNKNOWN" ? "unknown" : "incomplete") +
      "; only recorded checks and findings are shown.", ""
  ] : [];
  const scoreAvailable = Number.isFinite(s.score) && s.score >= 0 && s.score <= 100;
  const lines = ["# " + e(report.tool) + " — Repository Health", "", "> " + e(coverageNotice(report)), "",
    "Captured (UTC): " + captureTime(report.generatedAt), "",
    "Tool version: " + e(typeof report.version === "string" && report.version.trim() ? report.version : "not available"), "", "## Summary", "", "| Metric | Result |", "|---|---:|",
    "| " + (provisional ? "Observed score (provisional)" : "Health score") + " | " +
      (scoreAvailable ? "**" + e(s.score) + (provisional ? "/100** (grade not verified)" : isRecordedGrade(s.grade) ? "/100 (" + e(s.grade) + ")**" : "/100** (grade not available)") :
        "**not available** (grade not available)") + " |",
    "| Files enumerated | " + reportEnumeratedCount(report) + " |",
    "| Checks passed | " + reportPassedCount(s) + "/" + coverageCount(s.checksTotal) + " |",
    "| Findings | " + coverageCount(s.findings) + " |"];
  if (report.coverage) {
    const counts = report.coverage.counts;
    lines.push("", "## Coverage", "", "Read " + reportReadCount(counts) + " of " + coverageCount(counts?.filesDiscovered) + " enumerated files · " + coverageCount(counts?.bytesRead) + " bytes read.", "");
    // Missing or malformed issue evidence must not become an empty list
    // or abort the rest of the report. Keep only readable recorded entries.
    if (!issueListAvailable) lines.push("Coverage issue list unavailable or incomplete; only readable recorded issues are shown.");
    else if (!recordedIssues.length) lines.push("No coverage issues were recorded.");
    for (const issue of recordedIssues) lines.push("- **" + e(issue.code) + "**: " + e(issue.path));
    const limitNotice = coverageIssueLimitNotice({issues: recordedIssues});
    if (limitNotice) lines.push("", "> " + e(limitNotice));
  }
  lines.push("", "## Checks", "", ...sectionNotice, "| Check | Result | Points |", "|---|---|---:|");
  for (const check of recordedChecks) {
    if (!isRecordedCheckSlot(check)) { lines.push("| not available | not available | not available |"); continue; }
    const evidence = recordedCheckEvidence(check);
    const status = evidence.status === "pass" ? "PASS" : evidence.status === "review" ? "REVIEW" : "not available";
    lines.push("| " + markdownCheckLabel(check.id) + " | " + status + " | " + e(evidence.score) + " |");
  }
  if (unavailableChecks) lines.push("", "Checks list: not available");
  lines.push("", "## Findings", "", ...sectionNotice);
  const severities = inconsistentSeverityCounts(s) ? ["not available"] : ["Critical", "High", "Medium", "Low", "Info"].flatMap(label => {
    const count = s.severity?.[label.toLowerCase()];
    return Number.isSafeInteger(count) && count > 0 ? [label + ": " + count] : [];
  });
  if (recordedFindings.length && severities.length) {
    lines.push("**Observed findings by severity:** " + severities.join(" · "), "");
  }
  if (unavailableFindings) lines.push("Findings list: not available");
  else if (!recordedFindings.length) lines.push("No findings were observed within the inspected scope.");
  else for (const [index, item] of recordedFindings.entries()) lines.push(!isRecordedFindingSlot(item) ? (index + 1) + ". not available" : (index + 1) + ". **" + e(item.severity.toUpperCase()) + " — " + e(item.title) + "** (" +
    e((item.location?.file || "repository") + (item.location?.line ? ":" + item.location.line : "")) + "): " + e(item.message));
  lines.push("", "## Next steps", "");
  const available = recordedFindings.map((item, index) => ({ item, number: index + 1 })).filter(({item}) => isRecordedFindingSlot(item) && item.recommendation);
  const actions = available.slice(0,12);
  if (provisional) lines.push(status === "UNKNOWN" || !issueListAvailable
    ? "Capture fresh evidence with recorded coverage before using a gate."
    : "Resolve coverage issues and scan again before using a gate.", "");
  const incompleteFindingSlots = Array.from(recordedFindings).some(item => !isRecordedFindingSlot(item));
  if (incompleteCheckDetails) lines.push("Recorded check details are unavailable; recapture before relying on the checks.", "");
  if (unavailableFindings || incompleteFindingSlots) lines.push("Capture fresh evidence with recorded findings before using a gate.");
  if (!actions.length && !unavailableFindings && !incompleteFindingSlots) {
    if (recordedFindings.length) lines.push("Review the observed findings; no specific recommendations were recorded.");
    else if (!provisional && !incompleteCheckDetails) lines.push("Keep checks passing and review changes regularly.");
  } else if (actions.length) {
    if (available.length > actions.length) lines.push("Only the first " + actions.length + " of " + available.length + " recorded recommendations are shown below, in finding order (" + (available.length - actions.length) + " omitted from this summary).", "");
    actions.forEach(({item, number}, i) => lines.push((i+1) + ". **Finding " + number + ":** " + e(item.recommendation)));
  }
  lines.push("", "---", "", "Generated locally by " + e(report.tool) + ". The score is advisory, not a security certification.", "");
  return lines.join("\n");
}
