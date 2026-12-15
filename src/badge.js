import { safeHtml as escapeHtml } from "./review-render.js";
export function renderBadge(score, grade, coverage) {
  const value = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const complete = coverage?.complete === true && Array.isArray(coverage.issues) && coverage.issues.length === 0;
  const safeGrade = escapeHtml(grade || "—");
  const accessible = complete ? "Repository health " + value + "/100, grade " + safeGrade :
    "INCOMPLETE coverage, provisional observed score " + value + "/100";
  return '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="32" viewBox="0 0 260 32" role="img" aria-label="' + accessible + '">' +
    '<rect width="260" height="32" rx="7" fill="#202b3d"/><path d="M0 7a7 7 0 0 1 7-7h105v32H7a7 7 0 0 1-7-7z" fill="#344760"/>' +
    '<text x="54" y="21" font-family="Verdana,sans-serif" font-size="10" fill="#fff" text-anchor="middle">VEYROST HEALTH</text>' +
    '<text x="184" y="21" font-family="Verdana,sans-serif" font-size="12" font-weight="bold" fill="' + (complete ? '#8de5d5' : '#ffcb76') + '" text-anchor="middle">' +
    (complete ? value + '/100 ' + safeGrade : 'INCOMPLETE') + '</text></svg>';
}
