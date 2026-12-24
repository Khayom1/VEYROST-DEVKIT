import { safeHtml as e, coverageNotice, coverageStatus, displayReportCount, earlyReportReturnLink, htmlCaptureTime, htmlCheckLabel, scrollableReportTable, REPORT_NARROW_CSS, REPORT_LIGHT_CSS, REPORT_PRINT_CSS, REPORT_RETURN_LINK, REPORT_THEME_CHOICE } from "./review-render.js";
export function renderHtml(report) {
  const s = report.summary;
  const severities = ["Critical", "High", "Medium", "Low", "Info"].flatMap((label) => {
    const count = s.severity?.[label.toLowerCase()];
    return Number.isSafeInteger(count) && count > 0 ? [label + ": " + count] : [];
  });
  const severitySummary = severities.length
    ? '<p class="finding-severity-summary"><strong>Observed findings by severity:</strong> ' + severities.join(" · ") + "</p>"
    : "";
  const status = coverageStatus(report);
  const provisional = status !== "COMPLETE";
  const rows = report.checks.map((c) => "<tr><th scope=\"row\">" + htmlCheckLabel(c.id) + "</th><td>" + (c.passed ? "Passed" : "Review") + "</td><td>" + e(c.points) + "/" + e(c.possible) + "</td></tr>").join("");
  const findings = report.findings.length ? "<ul>" + report.findings.map((f) =>
    "<li><strong>" + e(f.severity.toUpperCase()) + " — " + e(f.title) + "</strong><p>" + e(f.message) + "</p><small>" +
    e(f.location?.file || "repository") + (f.location?.line ? ":" + e(f.location.line) : "") + "</small>" +
    (f.recommendation ? "<p><strong>Recommendation:</strong> " + e(f.recommendation) + "</p>" : "") + "</li>"
  ).join("") + "</ul>" : "<p>No findings were observed within the inspected scope.</p>";
  const sections = [...(report.coverage ? [["coverage", "Coverage"]] : []), ["checks", "Checks"], ["findings", "Findings"]];
  const contents = '<nav aria-label="Report contents"><h2 id="report-contents" tabindex="-1">In this report</h2><ul>' +
    sections.map(([id, title]) => '<li><a href="#report-' + id + '">' + title + "</a></li>").join("") + "</ul></nav>";
  const back = REPORT_RETURN_LINK;
  const counts = report.coverage?.counts;
  const count = (value) => e(displayReportCount(value));
  const coverage = report.coverage ? '<h2 id="report-coverage" tabindex="-1">Coverage</h2>' +
    earlyReportReturnLink(report.coverage.issues.length) + "<p>Read " + count(counts.filesRead) +
    " of " + count(counts.filesDiscovered) + " enumerated files · " + count(counts.bytesRead) + " bytes read</p>" +
    (report.coverage.issues.length
      ? "<ul>" + report.coverage.issues.map((issue) => "<li>" + e(issue.code) + ": " + e(issue.path) + "</li>").join("") + "</ul>"
      : "<p>No coverage issues were recorded.</p>") + back : "";
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    "<title>Coverage " + status.toLowerCase() + " — " + e(report.tool) + " report</title><style>body{font:1rem/1.55 system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;background:#0b1020;color:#e8edf7}main{background:#141c30;border:1px solid #536680;border-radius:18px;padding:28px}h1,h2{color:#9de6ff}strong{color:#fff}.score{margin-block:1.25em;font-weight:800}.score-value{display:block;font-size:3rem;line-height:1.2;font-variant-numeric:tabular-nums}.score-grade{display:block;font-size:1rem;font-weight:400;margin-block-start:.25em}@media screen and (max-width:480px){.score-value{font-size:clamp(1.5rem,12vw,3rem)}}.coverage{border-left:5px solid #ffcb76;padding:12px;background:#1d2a42}table{width:100%;border-collapse:collapse}caption{text-align:left;font-weight:600;padding:8px}td,th{text-align:left;padding:10px;border-bottom:1px solid #536680}li{margin:16px 0}small{color:#c1cde0}li,p,td,th{overflow-wrap:anywhere}" +
    "nav ul{display:flex;flex-wrap:wrap;gap:8px 20px;padding:0;list-style:none}nav li{margin:0}nav a,.report-return{color:#9de6ff;text-underline-offset:.18em}" +
    "nav a:focus-visible,.report-return:focus-visible,h2:focus-visible{outline:2px solid #ffcb76;outline-offset:3px}" + REPORT_NARROW_CSS + REPORT_LIGHT_CSS + REPORT_PRINT_CSS + "@media print{.score{font-size:11pt;break-inside:avoid}.score-value{font-size:24pt}.score-grade{font-size:11pt}}</style></head><body><main><h1>" + e(report.tool) + "</h1><p>Repository health report · Captured: " + htmlCaptureTime(report.generatedAt) +
    "</p><p class=\"coverage\">" + e(coverageNotice(report)) + "</p><p class=\"score\"><span class=\"score-value\">" + e(s.score) + "/100</span> <small class=\"score-grade\">" + (provisional ? "Provisional observed grade " : "Grade ") + e(s.grade) +
    "</small></p><p>" + count(s.filesScanned) + " files enumerated · " + count(s.checksPassed) + "/" + count(s.checksTotal) + " checks passed · " + count(s.findings) + " findings</p>" + severitySummary + contents + REPORT_THEME_CHOICE + coverage +
    '<h2 id="report-checks" tabindex="-1">Checks</h2>' +
    scrollableReportTable("checks", "Repository health checks", '<table><caption>Repository health checks</caption><thead><tr><th scope="col">Rule</th><th scope="col">Status</th><th scope="col">Points</th></tr></thead><tbody>' + rows + "</tbody></table>") + back +
    '<h2 id="report-findings" tabindex="-1">Findings</h2>' + earlyReportReturnLink(report.findings.length) +
    findings + back + "<p><small>Advisory results only. Not a security certification.</small></p></main></body></html>";
}
