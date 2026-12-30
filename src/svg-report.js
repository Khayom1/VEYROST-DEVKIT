import { isRecordedGrade } from "./score-explain.js";
import { safeHtml as escapeHtml, coverageStatus, coverageCount, coverageIssueLimitNotice } from "./review-render.js";
function recordedCaptureTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return "not available";
  const parsed = Date.parse(value);
  const canonical = Number.isFinite(parsed) && new Date(parsed).toISOString();
  return canonical === value || canonical === value.replace(/Z$/, ".000Z") ? canonical : "not available";
}
export function renderSvg(report) {
  const score = report.summary.score;
  const scoreAvailable = Number.isFinite(score) && score >= 0 && score <= 100;
  const status = coverageStatus(report);
  const complete = status === "COMPLETE";
  const verifiedScore = complete && scoreAvailable;
  const gradeAvailable = verifiedScore && isRecordedGrade(report.summary.grade);
  const grade = gradeAvailable ? escapeHtml(report.summary.grade) : "?";
  // A withheld provisional score is not a verified numeric result, even if
  // the underlying observation is recorded in the accessible description.
  const scoreCaption = verifiedScore ? "OUT OF 100" : scoreAvailable ? "NOT VERIFIED" : "NOT AVAILABLE";
  const title = escapeHtml(report.tool);
  const accessibleName = complete ? title + (verifiedScore ? " health score" : " health score unavailable") :
    (status === "UNKNOWN" ? "Unknown coverage: " : "Incomplete ") + title + " health scorecard";
  const coveragePrefix = complete ? "" : status === "UNKNOWN" ? "UNKNOWN coverage. " : "INCOMPLETE scan. ";
  const accessibleDetail = verifiedScore ? "Repository health score " + score + " out of 100, grade " + (gradeAvailable ? grade : "not available") + "." :
    coveragePrefix + (scoreAvailable ? "Provisional observed score " + score + " out of 100." : "Recorded score not available.") +
    " No verified grade was assigned.";
  // Keep the compact card bounded; only display a recorded version in its normal token form.
  const version = typeof report.version === "string" &&
    (/^[0-9][0-9A-Za-z.+-]{0,31}$/.test(report.version) ||
     /^\d{1,3}\.\d{1,3}\.\d{1,3}(?:[-+][A-Za-z0-9.-]{1,32})?$/.test(report.version)) ? report.version : "not available";
  const capture = "Captured UTC: " + recordedCaptureTime(report.generatedAt);
  const versionLabel = "Tool version: " + version;
  const provenance = capture + " · " + versionLabel;
  // Snapshot-valid version tokens can exceed the old single-line limit.
  // Keep the complete recorded value in the card, using two footer lines.
  const provenanceText = version.length > 32
    ? '<tspan x="64" y="510">' + escapeHtml(capture) + '</tspan><tspan x="64" y="528">' + escapeHtml(versionLabel) + '</tspan>'
    : escapeHtml(provenance);
  // The card is one accessible image. Include the visible footer's recorded
  // counts in its description, retaining unavailable fields rather than zero.
  const passed = coverageCount(report.summary.checksPassed);
  const total = coverageCount(report.summary.checksTotal);
  // Read and enumerated counters must come from the same coverage record.
  // Do not manufacture a ratio by using a conflicting legacy summary count.
  const counts = report.coverage?.counts;
  const hasReadEvidence = counts !== null && typeof counts === "object" && !Array.isArray(counts);
  const files = coverageCount(hasReadEvidence ? counts.filesDiscovered : report.summary.filesScanned);
  const read = coverageCount(counts?.filesRead);
  const fileLine = hasReadEvidence ? read + "/" + files + " FILES READ" : files + " FILES ENUMERATED";
  const countDescription = ". Files enumerated: " + files + ". Files read: " +
    (hasReadEvidence ? read : "not available") + ". " +
    "Checks passed: " + passed + " of " + total + ". Generated locally.";
  const label = complete ? (verifiedScore ? (gradeAvailable ? escapeHtml(report.summary.label || "Repository health") : "GRADE UNAVAILABLE") : "SCORE UNAVAILABLE") : status === "UNKNOWN" ? "UNKNOWN COVERAGE" : "INCOMPLETE SCAN";
  const issueLimitNotice = coverageIssueLimitNotice(report.coverage);
  const circumference = 2 * Math.PI * 112;
  const dash = verifiedScore ? (score / 100) * circumference : 0;
  // A round cap paints a dot even for a zero-length SVG dash. Keep only the track in that state.
  const arcVisibility = dash === 0 ? ' visibility="hidden"' : "";
  // Retain intrinsic image dimensions but fit standalone cards to their viewport.
  // Mobile browsers can scale a wide layout viewport down to a small touch display.
  // Forced colors uses the system palette; a narrow track and thick arc remain distinct without hue.
  return '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540" role="img" aria-labelledby="title" aria-describedby="desc">' +
    '<title id="title">' + accessibleName + '</title><desc id="desc">' + accessibleDetail + ' ' + (issueLimitNotice ? escapeHtml(issueLimitNotice) + ' ' : '') + escapeHtml(provenance + countDescription) + '</desc>' +
    '<style>svg:root{max-width:100%;height:auto}@media screen and (max-width:480px),screen and (pointer:coarse){.score-status-label{font-size:42px;font-weight:600}}' +
    '@media(forced-colors:active){.score-background{fill:Canvas}text{fill:CanvasText}.score-frame,.score-track,.score-arc{stroke:CanvasText}.score-track{stroke-width:4}.score-decoration{display:none}}' +
    '@keyframes scoreReveal{from{stroke-dasharray:0 ' + circumference + '}to{stroke-dasharray:' + dash + ' ' + circumference + '}}@keyframes pulse{0%,100%{r:8px}50%{r:13px}}@media(prefers-reduced-motion:no-preference){.score-arc{animation:scoreReveal 1.4s ease-out both}.pulse{animation:pulse 2.2s ease-in-out 2}}@media(prefers-reduced-motion:reduce){.score-arc,.pulse{animation:none}}' +
    '@media print{.score-background{fill:none}text{fill:#171717}.score-frame,.score-arc,.score-track{stroke:#171717}.score-track{stroke-width:4}.score-decoration{display:none}.score-arc,.pulse{animation:none}}</style>' +
    '<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#0b1020"/><stop offset="1" stop-color="#192b4a"/></linearGradient><linearGradient id="accent"><stop stop-color="#56e0c2"/><stop offset="1" stop-color="#66aaff"/></linearGradient></defs>' +
    '<rect class="score-background" width="960" height="540" rx="32" fill="url(#bg)"/><circle class="score-decoration" cx="790" cy="110" r="130" fill="#5a9cff" opacity=".08"/>' +
    '<g class="score-decoration" fill="none" stroke="#31506d" stroke-width="2"><circle cx="790" cy="110" r="72"/><circle cx="790" cy="110" r="98"/><circle cx="790" cy="110" r="122"/></g>' +
    '<path class="score-frame" d="M0 0H960V540H0Z" fill="none" stroke="#39506f" stroke-width="3"/>' +
    '<text x="64" y="86" fill="#8ee7e0" font-family="system-ui,sans-serif" font-size="22" letter-spacing="5">REPOSITORY INTELLIGENCE</text>' +
    '<text x="64" y="144" fill="#f4f8ff" font-family="system-ui,sans-serif" font-weight="700" font-size="42">' + title + '</text>' +
    '<circle class="score-track" cx="270" cy="324" r="112" stroke="#263d59" stroke-width="18" fill="none"/><circle cx="270" cy="324" r="112" class="score-arc"' + arcVisibility + ' stroke="url(#accent)" stroke-width="18" fill="none" stroke-linecap="round" stroke-dasharray="' + dash + ' ' + circumference + '" transform="rotate(-90 270 324)"></circle>' +
    '<text x="270" y="332" fill="#ffffff" text-anchor="middle" font-family="system-ui,sans-serif" font-size="64" font-weight="800">' + (verifiedScore ? score : '?') + '</text>' +
    '<text x="270" y="370" fill="#9db4d0" text-anchor="middle" font-family="system-ui,sans-serif" font-size="18">' + scoreCaption + '</text>' +
    '<text x="470" y="264" fill="#a9bfdc" font-family="system-ui,sans-serif" font-size="22">HEALTH GRADE</text>' +
    '<text x="470" y="350" fill="#ffffff" font-family="system-ui,sans-serif" font-size="92" font-weight="800">' + grade + '</text>' +
    '<text class="score-status-label" x="470" y="396" fill="#8ee7e0" font-family="system-ui,sans-serif" font-size="24">' + label + '</text>' +
    (issueLimitNotice ? '<text class="score-issue-limit" x="470" y="442" fill="#ffcb76" font-family="system-ui,sans-serif" font-size="24">ISSUE LIST CAPPED</text>' : '') +
    '<text x="64" y="490" fill="#8197b5" font-family="system-ui,sans-serif" font-size="16">' + fileLine + ' · ' + passed + '/' + total + ' CHECKS PASSED · GENERATED LOCALLY</text>' +
    '<text class="score-provenance" x="64" y="515" fill="#c1cde0" font-family="system-ui,sans-serif" font-size="16">' + provenanceText + '</text>' +
    '<path class="score-decoration" d="M0 180H960" stroke="#294361" opacity=".6"/><path class="score-decoration" d="M35 0V540" stroke="#294361" opacity=".4"/>' +
    '<circle class="pulse score-decoration" cx="790" cy="110" r="8" fill="#74e6d3"/>' +
    '</svg>';
}
