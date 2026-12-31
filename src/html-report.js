import { isRecordedGrade } from "./score-explain.js";
import { safeHtml as e, htmlUi, htmlRaw, htmlCoverageIssueLimitNotice, coverageNotice, coverageStatus, coverageCount, reportEnumeratedCount, reportReadCount, reportPassedCount, inconsistentSeverityCounts, findingListUnavailable, isRecordedFindingSlot, checkListUnavailable, isRecordedCheckSlot, recordedCheckEvidence, earlyReportReturnLink, htmlCaptureTime, htmlCheckLabel, scrollableReportTable, REPORT_NARROW_CSS, REPORT_LIGHT_CSS, REPORT_PRINT_CSS, reportReturnLink, reportThemeChoice } from "./review-render.js";
import { htmlText, htmlDocumentLanguage, htmlLocaleFontCss } from "./html-locale.js";
// Devanagari's local print metrics can put a short closing note on its own
// sheet. Keep the reader's text size/line height and finding separation;
// slightly reduce paragraph whitespace inside Hindi findings in print only.
const HINDI_SCAN_PRINT_CSS = "@media print{#report-findings ~ ul > li > p{margin-block:.8em}main > p:last-child{break-before:avoid;break-inside:avoid}}";
export function renderHtml(report, locale = "en") {
  const t = (key, values) => htmlUi(locale, key, values);
  const s = report.summary;
  const unavailableFindings = findingListUnavailable(report);
  const unavailableChecks = checkListUnavailable(report);
  const recordedChecks = Array.isArray(report.checks) ? report.checks : [];
  const incompleteCheckDetails = unavailableChecks || Array.from(recordedChecks).some(check => !isRecordedCheckSlot(check));
  const recordedFindings = Array.isArray(report.findings) ? report.findings : [];
  const incompleteFindingDetails = unavailableFindings || Array.from(recordedFindings).some(finding => !isRecordedFindingSlot(finding));
  const severities = inconsistentSeverityCounts(s) ? [t("not available")] : ["Critical", "High", "Medium", "Low", "Info"].flatMap((label) => {
    const count = s.severity?.[label.toLowerCase()];
    return Number.isSafeInteger(count) && count > 0 ? [t(label) + ": " + count] : [];
  });
  const severitySummary = severities.length
    ? '<p class="finding-severity-summary"><strong>' + t("Observed findings by severity:") + '</strong> ' + severities.join(" · ") + "</p>"
    : "";
  const status = coverageStatus(report);
  const provisional = status !== "COMPLETE";
  const scoreAvailable = Number.isFinite(s.score) && s.score >= 0 && s.score <= 100;
  // A direct contents/fragment jump can put the top coverage warning far off-screen.
  // Qualify the detailed section's heading and accessible description without
  // calling individual observed findings inaccurate or changing their data.
  const sectionCoverage = provisional ? t(status === "UNKNOWN" ? "unknown coverage" : "incomplete coverage") : "";
  const sectionTitle = (id, title) => t(title) + (id !== "coverage" && sectionCoverage ? " (" + sectionCoverage + ")" : "");
  const sectionHeading = (id, title) => t(title) + (sectionCoverage ? ' <small class="report-section-coverage" id="report-' + id + '-coverage">(' + sectionCoverage + ')</small>' : "");
  const sectionDescription = id => sectionCoverage ? ' aria-describedby="report-' + id + '-coverage"' : "";
  const rows = Array.from(recordedChecks, (c) => {
    if (!isRecordedCheckSlot(c)) return '<tr><th scope="row">' + t("not available") + "</th><td>" + t("not available") + "</td><td>" + t("not available") + "</td></tr>";
    const evidence = recordedCheckEvidence(c, locale);
    const status = evidence.status === "pass" ? "Passed" : evidence.status === "review" ? "Review" : "not available";
    return "<tr><th scope=\"row\">" + htmlCheckLabel(c.id, locale) + "</th><td>" + t(status) + "</td><td>" + e(evidence.score) + "</td></tr>";
  }).join("");
  const findings = unavailableFindings ? "<p>" + t("Findings") + ": " + t("not available") + "</p>" : recordedFindings.length ? "<ul" + sectionDescription("findings") + ">" + Array.from(recordedFindings, (f) =>
    !isRecordedFindingSlot(f) ? "<li>" + t("not available") + "</li>" : "<li><strong>" + htmlRaw(locale, f.severity.toUpperCase() + " — " + f.title) + "</strong><p>" + htmlRaw(locale, f.message) + "</p><small>" +
    htmlRaw(locale, (f.location?.file || "repository") + (f.location?.line ? ":" + f.location.line : ""), "") + "</small>" +
    (f.recommendation ? "<p><strong>" + t("Recommendation:") + "</strong> " + htmlRaw(locale, f.recommendation) + "</p>" : "") + "</li>"
  ).join("") + "</ul>" : "<p>" + t("No findings were observed within the inspected scope.") + "</p>";
  const sections = [...(report.coverage ? [["coverage", "Coverage"]] : []), ["checks", "Checks"], ["findings", "Findings"]];
  const contents = '<nav aria-label="' + t("Report contents") + '"><h2 id="report-contents" tabindex="-1">' + t("In this report") + '</h2><ul>' +
    sections.map(([id, title]) => '<li><a href="#report-' + id + '">' + sectionTitle(id, title) + "</a></li>").join("") + "</ul></nav>";
  const back = reportReturnLink(locale);
  const counts = report.coverage?.counts;
  const issueList = report.coverage?.issues;
  const recordedIssues = Array.isArray(issueList) ? issueList.filter(issue =>
    issue && typeof issue === "object" && typeof issue.code === "string" &&
      typeof issue.path === "string") : [];
  const issueListAvailable = Array.isArray(issueList) && recordedIssues.length === issueList.length;
  const unavailableIssueNotice = issueListAvailable ? "" :
    "<p>" + t("Coverage issue list unavailable or incomplete; only readable recorded issues are shown.") +
    " " + t("Capture fresh evidence with recorded coverage before using a gate.") + "</p>";
  const coverage = report.coverage ? '<h2 id="report-coverage" tabindex="-1">' + t("Coverage") + '</h2>' +
    earlyReportReturnLink(recordedIssues.length, locale) + "<p>" + t("Read {read} of {discovered} enumerated files · {bytes} bytes read", {
      read: reportReadCount(counts, locale), discovered: coverageCount(counts?.filesDiscovered, locale), bytes: coverageCount(counts?.bytesRead, locale) }) + "</p>" +
    unavailableIssueNotice + (recordedIssues.length
      ? "<ul>" + recordedIssues.map((issue) => "<li>" + htmlRaw(locale, issue.code + ": " + issue.path, "") + "</li>").join("") + "</ul>"
      : issueListAvailable ? "<p>" + t("No coverage issues were recorded.") + "</p>" : "") + htmlCoverageIssueLimitNotice({issues: recordedIssues}, locale) + back : "";
  return "<!doctype html><html lang=\"" + e(htmlDocumentLanguage(locale)) + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    "<title>" + t("Coverage {status} — {tool} report", { status: locale === "en" ? status.toLowerCase() : htmlText(locale, status), tool: report.tool }) + "</title><style>body{font:1rem/1.55 system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;background:#0b1020;color:#e8edf7}main{background:#141c30;border:1px solid #536680;border-radius:18px;padding:28px}h1,h2{color:#9de6ff}strong{color:#fff}.score{margin-block:1.25em;font-weight:800}.score-value{display:block;font-size:3rem;line-height:1.2;font-variant-numeric:tabular-nums}.score-grade{display:block;font-size:1rem;font-weight:400;margin-block-start:.25em}.report-section-coverage{font-size:1rem;font-weight:400}@media screen and (max-width:480px){.score-value{font-size:clamp(1.5rem,12vw,3rem)}}.coverage{border-left:5px solid #ffcb76;padding:12px;background:#1d2a42}table{width:100%;border-collapse:collapse}caption{text-align:left;font-weight:600;padding:8px}td,th{text-align:left;padding:10px;border-bottom:1px solid #536680}li{margin:16px 0}small{color:#c1cde0}li,p,td,th{overflow-wrap:anywhere}" +
    "nav ul{display:flex;flex-wrap:wrap;gap:8px 20px;padding:0;list-style:none}nav li{margin:0}nav a,.report-return{color:#9de6ff;text-underline-offset:.18em}" +
    "nav a:focus-visible,.report-return:focus-visible,h2:focus-visible{outline:2px solid #ffcb76;outline-offset:3px}" + REPORT_NARROW_CSS + REPORT_LIGHT_CSS + REPORT_PRINT_CSS + "@media print{.score{font-size:11pt;break-inside:avoid}.score-value{font-size:24pt}.score-grade,.report-section-coverage{font-size:11pt}}" + htmlLocaleFontCss(locale) + (locale === "hi" ? HINDI_SCAN_PRINT_CSS : "") + "</style></head><body><main><h1>" + e(report.tool) + "</h1><p>" + t("Repository health report") + " · " + t("Captured:") + " " + htmlCaptureTime(report.generatedAt, locale) +
    " · " + t("Tool version:") + ' <span class="report-tool-version">' +
    (typeof report.version === "string" && report.version.trim() ? e(report.version) : t("not available")) + "</span>" +
    "</p><p class=\"coverage\">" + t(coverageNotice(report)) + "</p><p class=\"score\"><span class=\"score-value\">" + (scoreAvailable ? e(s.score) + "/100" : t("not available")) + "</span> <small class=\"score-grade\">" +
    (!scoreAvailable ? t("Grade") + ": " + t("not available") :
      provisional ? t("Provisional score; grade not verified") :
      isRecordedGrade(s.grade) ? t("Grade") + " " + e(s.grade) : t("Grade") + ": " + t("not available")) +
    "</small></p><p>" + t("{files} files enumerated · {passed}/{total} checks passed · {findings} findings", { files: reportEnumeratedCount(report, locale), passed: reportPassedCount(s, locale), total: coverageCount(s.checksTotal, locale), findings: coverageCount(s.findings, locale) }) + "</p>" +
    (locale === "en" ? "" : '<p class="report-source-language">' + t("Raw findings, messages and identifiers remain in their original language.") + "</p>") + contents + reportThemeChoice(locale) + coverage +
    '<h2 id="report-checks" tabindex="-1">' + sectionHeading("checks", "Checks") + '</h2>' +
    scrollableReportTable("checks", htmlText(locale, "Repository health checks"), '<table' + sectionDescription("checks") + '><caption>' + t("Repository health checks") + '</caption><thead><tr><th scope="col">' + t("Rule") + '</th><th scope="col">' + t("Status") + '</th><th scope="col">' + t("Points") + '</th></tr></thead><tbody>' + rows + "</tbody></table>", locale) +
    (unavailableChecks ? "<p>" + t("Checks") + ": " + t("not available") + "</p>" : "") +
    (incompleteCheckDetails ? '<p class="check-recovery">' + t("Recorded check details are unavailable; recapture before relying on the checks.") + "</p>" : "") + back +
    '<h2 id="report-findings" tabindex="-1">' + sectionHeading("findings", "Findings") + '</h2>' + earlyReportReturnLink(recordedFindings.length, locale) +
    severitySummary + findings + (incompleteFindingDetails ? '<p class="finding-recovery">' + t("Recorded finding details are unavailable; recapture before relying on the findings.") + "</p>" : "") + back + "<p><small>" + t("Advisory results only. Not a security certification.") + "</small></p></main></body></html>";
}
