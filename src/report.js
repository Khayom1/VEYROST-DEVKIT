import { isRecordedGrade } from "./score-explain.js";
import { safeTerminal, coverageNotice, coverageStatus, coverageCount, reportEnumeratedCount, reportReadCount, inconsistentSeverityCounts, findingListUnavailable, isRecordedFindingSlot, checkListUnavailable, isRecordedCheckSlot, recordedCheckEvidence, coverageIssueLimitNotice } from "./review-render.js";
export function createReport(scan, assessment) {
  return {
    tool:"VEYROST-DEVKIT", schemaVersion:1, generatedAt:new Date().toISOString(),
    repository:scan.root, coverage:scan.coverage,
    summary:{score:assessment.score,grade:assessment.grade,filesScanned:scan.fileCount,detectedSecrets:scan.secrets.length},
    checks:assessment.checks,recommendations:assessment.recommendations,findings:scan.secrets
  };
}
export function formatTerminal(report) {
  const s=report.summary;
  const unavailableFindings = findingListUnavailable(report);
  const unavailableChecks = checkListUnavailable(report);
  const recordedChecks = Array.isArray(report.checks) ? report.checks : [];
  const incompleteCheckDetails = unavailableChecks || Array.from(recordedChecks).some(check => !isRecordedCheckSlot(check));
  const recordedFindings = Array.isArray(report.findings) ? report.findings : [];
  const findingCount=coverageCount(s.findings);
  const highCounts=[s.severity?.critical,s.severity?.high];
  const highCount=coverageCount(!inconsistentSeverityCounts(s) && highCounts.every(value=>Number.isSafeInteger(value)&&value>=0)
    ? highCounts[0]+highCounts[1] : undefined);
  const provisional=coverageStatus(report)!=="COMPLETE";
  const issueList = report.coverage?.issues;
  const recordedIssues = Array.isArray(issueList) ? issueList.filter(issue =>
    issue && typeof issue === "object" && typeof issue.code === "string" &&
      typeof issue.path === "string") : [];
  const issueListAvailable = Array.isArray(issueList) && recordedIssues.length === issueList.length;
  const scoreAvailable=Number.isFinite(s.score) && s.score >= 0 && s.score <= 100;
  const recorded = report.generatedAt;
  const capturedAt = typeof recorded === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(recorded) ? Date.parse(recorded) : NaN;
  const canonical = Number.isFinite(capturedAt) && new Date(capturedAt).toISOString();
  const captureLabel = canonical && (canonical === recorded || canonical === recorded.replace(/Z$/, ".000Z"))
    ? canonical : "not available";
  const lines=["","VEYROST-DEVKIT — Repository Health Report","========================================",
    "Captured (UTC): "+captureLabel,
    "Tool version: "+safeTerminal(typeof report.version === "string" && report.version.trim() ? report.version : "not available"),
    coverageNotice(report),
    (provisional?"Observed score (provisional): ":"Health score: ")+(scoreAvailable
      ? safeTerminal(s.score)+(provisional?"/100 (grade not verified)":"/100 ("+(isRecordedGrade(s.grade)?"Grade "+safeTerminal(s.grade):"grade not available")+")")
      : "not available (grade not available)"),
    "Files enumerated: "+reportEnumeratedCount(report),
    "Findings: "+findingCount+" ("+highCount+" high/critical)"];
  if(report.coverage) {
    const counts = report.coverage.counts;
    lines.push("Read "+reportReadCount(counts)+" of "+coverageCount(counts?.filesDiscovered)+
      " enumerated files · "+coverageCount(counts?.bytesRead)+" bytes read");
    // Do not mistake malformed recorded evidence for an empty issue list.
    if (!issueListAvailable) lines.push("Coverage issue list unavailable or incomplete; only readable recorded issues are shown.");
    else if (!recordedIssues.length) lines.push("No coverage issues were recorded.");
    for(const issue of recordedIssues) lines.push("COVERAGE "+safeTerminal(issue.code)+" "+safeTerminal(issue.path));
    const limitNotice=coverageIssueLimitNotice({issues: recordedIssues});
    if(limitNotice) lines.push(safeTerminal(limitNotice));
  }
  lines.push("","Checks:");
  for(const check of recordedChecks) {
    if (!isRecordedCheckSlot(check)) { lines.push("not available  not available (not available)"); continue; }
    const evidence = recordedCheckEvidence(check);
    const status = evidence.status === "pass" ? "PASS" : evidence.status === "review" ? "REVIEW" : "not available";
    lines.push(status+"  "+safeTerminal(check.id || check.name)+" ("+evidence.score+")");
  }
  if(unavailableChecks) lines.push("Checks list: not available");
  if(recordedFindings.length) {
    lines.push("","Findings:");
    for(const [index,item] of recordedFindings.entries()) lines.push(!isRecordedFindingSlot(item) ? "Finding "+(index+1)+": not available" : "Finding "+(index+1)+": "+safeTerminal((item.severity || "info").toUpperCase()+" "+(item.ruleId || item.type || "")+" "+
      (item.location?.file || "repository")+(item.location?.line?":"+item.location.line:"")+" — "+(item.title || "")+". "+(item.message || "")));
  } else if (unavailableFindings) lines.push("","Findings list: not available");
  else lines.push("","No findings were observed within the inspected scope.");
  // Coverage recovery is actionable even if no finding recommends a step.
  // Unknown metadata cannot be repaired by assuming a clean observation.
  if(provisional) {
    lines.push("",coverageStatus(report)==="UNKNOWN" || !issueListAvailable
      ? "Capture fresh evidence with recorded coverage before using a gate."
      : "Resolve coverage issues and scan again before using a gate.");
  }
  if (incompleteCheckDetails) lines.push("", "Recorded check details are unavailable; recapture before relying on the checks.");
  if (Array.from(recordedFindings).some(item => !isRecordedFindingSlot(item)))
    lines.push("", "Capture fresh evidence with recorded findings before using a gate.");
  const actions=recordedFindings.map((item,index)=>({item,number:index+1})).filter(({item})=>isRecordedFindingSlot(item)&&item.recommendation) || [];
  if(actions.length) {
    const preview = actions.slice(0,10);
    const heading = actions.length > preview.length
      ? "Recommended next steps (showing "+preview.length+" of "+actions.length+"):"
      : "Recommended next steps:";
    lines.push("",heading);
    preview.forEach(({item,number},i)=>lines.push((i+1)+". Finding "+number+": "+safeTerminal(item.recommendation)));
  }
  lines.push("");
  return lines.join("\n");
}
