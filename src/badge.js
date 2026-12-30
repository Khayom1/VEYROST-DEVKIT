import { isRecordedGrade } from "./score-explain.js";
import { safeHtml as escapeHtml, coverageStatus } from "./review-render.js";
export function renderBadge(score, grade, coverage) {
  const available = Number.isFinite(score) && score >= 0 && score <= 100;
  const value = available ? Math.round(score) : null;
  const status = coverageStatus({coverage});
  const complete = status === "COMPLETE";
  const verified = complete && available;
  const gradeAvailable = verified && isRecordedGrade(grade);
  const safeGrade = gradeAvailable ? escapeHtml(grade) : "?";
  const accessible = verified ? "Repository health " + value + "/100, grade " + (gradeAvailable ? safeGrade : "not available") :
    status + " coverage, " + (available ? "provisional observed score " + value + "/100" : "recorded score not available");
  const label = verified ? value + "/100 " + safeGrade : complete ? "UNAVAILABLE" : status;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="32" viewBox="0 0 260 32" role="img" aria-label="' + accessible + '">' +
    '<style>@media(forced-colors:active){.badge-base,.badge-heading{fill:Canvas}.badge-divider,.badge-border{display:inline;stroke:CanvasText}text{fill:CanvasText}}@media print{.badge-base,.badge-heading{fill:none}.badge-divider,.badge-border{display:inline;stroke:#171717}text{fill:#171717}}</style>' +
    '<rect class="badge-base" width="260" height="32" rx="7" fill="#202b3d"/><path class="badge-heading" d="M0 7a7 7 0 0 1 7-7h105v32H7a7 7 0 0 1-7-7z" fill="#344760"/>' +
    '<rect class="badge-border" x=".5" y=".5" width="259" height="31" rx="6.5" fill="none" display="none"/><path class="badge-divider" d="M112 1V31" fill="none" display="none"/>' +
    '<text x="54" y="21" font-family="Verdana,sans-serif" font-size="10" fill="#fff" text-anchor="middle">VEYROST HEALTH</text>' +
    '<text x="184" y="21" font-family="Verdana,sans-serif" font-size="12" font-weight="bold" fill="' + (gradeAvailable ? '#8de5d5' : '#ffcb76') + '" text-anchor="middle">' +
    label + '</text></svg>';
}
