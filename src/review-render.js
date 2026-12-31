import { renderTextSummary, renderJsonSummary, humanScoreChange, coverageSummary, coverageIssueLimitNotice } from "./review-summary.js";
import { htmlText, htmlDocumentLanguage, htmlLocaleFontCss } from "./html-locale.js";
export { coverageIssueLimitNotice } from "./review-summary.js";

/** Escape terminal controls and explicit directional formatting without concealing their presence.
 * Ordinary RTL letters, combining marks and shaping joiners remain unchanged. */
export function safeTerminal(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,
    (character) => "\\u" + character.charCodeAt(0).toString(16).padStart(4,"0"));
}
export function safeHtml(value) {
  return safeTerminal(value).replace(/[&<>"']/g, (character) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
}
export function htmlUi(locale, key, values) { return safeHtml(htmlText(locale, key, values)); }
export function htmlRaw(locale, value, language = "en") {
  const text = safeHtml(value);
  return locale === "en" ? text : '<span lang="' + safeHtml(language) + '">' + text + "</span>";
}
export function safeMarkdown(value) {
  return safeTerminal(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/[\\\x60*_[\]{}()#!|~]/g, "\\$&");
}
export function coverageStatus(report) {
  if (report.coverage?.complete === true && Array.isArray(report.coverage.issues) && report.coverage.issues.length === 0) return "COMPLETE";
  return report.coverage ? "INCOMPLETE" : "UNKNOWN";
}
export function coverageNotice(report) {
  const state = coverageStatus(report);
  if (state === "COMPLETE") return "COMPLETE for the declared scan policy. This is not a security certification.";
  if (state === "UNKNOWN") return "INCOMPLETE / UNKNOWN coverage: this report has no verifiable coverage metadata.";
  return "INCOMPLETE: the score and findings describe only inspected evidence; do not use this report as a clean gate.";
}
// A native caption describes the whole table, not just the columns currently in view.
// Keep its text inside the scrollport even when translated columns require sideways scrolling.
function scrollCaptionCss(prefix = "") {
  const region = prefix + ".report-table-scroll";
  return region + "{container-type:inline-size}" + region + " caption{position:sticky;inset-inline-start:0;box-sizing:border-box;max-inline-size:calc(100vw - 100px);max-inline-size:100cqi;overflow-wrap:anywhere}";
}
// Keep a detailed check's row label beside its later columns during sideways
// scrolling. Reserve enough width for the remaining cells; do not pin labels
// in the more constrained enlarged-text phone layout or alter printed tables.
function pinnedCheckColumnCss(prefix = "", enlarged = false) {
  const cell = prefix + "#report-checks-scroll-help + .report-table-scroll tr > :first-child";
  const width = enlarged ? "min-inline-size:7em;inline-size:7em;max-inline-size:7em" : "min-inline-size:6em;max-inline-size:8em";
  // An opaque, palette-aware boundary separates pinned text from any
  // partially visible neighboring column without occupying the data area.
  return cell + "{position:sticky;inset-inline-start:0;z-index:1;background:Canvas;overflow-wrap:anywhere;" + width + "}" +
    cell + '::after{content:"";position:absolute;inset-block:0;inset-inline-end:0;border-inline-end:1px solid currentColor;pointer-events:none}';
}
// Give evidence more room on narrow screens while retaining semantic table layout.
// At larger default text sizes, leave the whole page responsive and scroll only the tables.
// The mixed breakpoint keeps ordinary 320px layouts unchanged while covering 200% default text.
// Keep the referenced hint container present, but hide its child when scrolling
// is not offered. aria-describedby includes directly referenced hidden text;
// hiding the child instead avoids false directions on desktop and in print.
export const REPORT_NARROW_CSS = ".report-table-scroll{display:contents}.report-table-hint > p{display:none;margin:0}" +
  // Long translated headings, standalone return links and color controls
  // should wrap inside the page instead of forcing horizontal page scrolling.
  // Keep the reader's chosen font sizes and the radio's intrinsic dimensions.
  "@media screen{h1,h2,h3,.report-return,.report-theme legend,.report-theme label{overflow-wrap:anywhere}" +
  ".report-theme legend{max-inline-size:100%}.report-theme label{min-inline-size:0;max-inline-size:100%}.report-theme input{flex:none}}" +
  // CJK fullwidth parentheses around an ASCII gate label can remain
  // unbreakable even with emergency wrapping. Offer explicit break
  // opportunities only in constrained enlarged-text screens, not print.
  ".report-title-break{display:none}" +
  "@media screen and (max-width:calc(10em - 50px)),screen and (min-width:481px) and (max-width:calc(13em - 98px)){.report-title-break{display:inline}}" +
  // A fragment navigation aligns a focused heading with the viewport edge.
  // Leave its entire outline visible at ordinary text sizes too; print is
  // unaffected and the existing enlarged-heading hierarchy stays intact.
  "@media screen{h2[tabindex=\"-1\"]{scroll-margin-block-start:8px}}" +
  "@media screen and (max-width:480px){" +
  "body{margin:16px auto;padding:0 12px}main{padding:12px}" +
  "h1,h2{overflow-wrap:anywhere}main ul{padding-inline-start:20px}main nav ul{padding-inline-start:0}" +
  "th,td{padding:6px 4px}thead th{overflow-wrap:normal}" +
  "}@media screen and (max-width:18em),screen and (max-width:calc(24em - 80px)){" +
  ".report-table-scroll{display:block;max-width:100%;overflow-x:auto}" +
  ".report-table-scroll:focus-visible{outline:2px solid currentColor;outline-offset:3px}" +
  ".report-table-hint > p{display:block;margin-block:8px}" +
  ".report-table-scroll table{min-width:18em}.report-table-scroll th,.report-table-scroll td{overflow-wrap:normal}" + scrollCaptionCss() + "}" +
  // Translated headings can be wider than their English equivalents on small screens.
  "@media screen and (max-width:480px){html:not([lang=en]) .report-table-scroll{display:block;max-width:100%;overflow-x:auto}" +
  "html:not([lang=en]) .report-table-scroll:focus-visible{outline:2px solid currentColor;outline-offset:3px}" +
  "html:not([lang=en]) .report-table-hint > p{display:block;margin-block:8px}" +
  "html:not([lang=en]) .report-table-scroll td,html:not([lang=en]) .report-table-scroll th{overflow-wrap:normal}" + scrollCaptionCss("html:not([lang=en]) ") + "}" +
  // Only pin when the actual scrollport can retain at least 16em of space.
  // The container query also accounts for the report's own maximum width at
  // very large default text sizes. Unsupported queries leave native scrolling.
  "@media screen and (min-width:calc(16em + 50px)) and (max-width:480px){@container (min-width:16em){" + pinnedCheckColumnCss("html:not([lang=en]) ") + "}}" +
  "@media screen and (min-width:calc(16em + 98px)) and (max-width:calc(24em - 80px)){@container (min-width:16em){" + pinnedCheckColumnCss("", true) + "}}" +
  // At enlarged default text, a long translated section heading can consume an
  // entire short screen. Keep its hierarchy relative to the reader's text size,
  // leave the early return reachable, and avoid clipping the focused outline.
  "@media screen and (max-width:480px) and (max-width:calc(24em - 80px)){h2{font-size:1.25rem;line-height:1.25;margin-block:.75em .35em;scroll-margin-block-start:8px}}";
function lightThemeCss(root) {
  const within = (...selectors) => selectors.map(selector => root + " " + selector).join(",");
  return root + "{color-scheme:light;background:#f4f7fb;color:#172335}" +
    within("main") + "{background:#fff;border-color:#a4b3c4}" +
    within("h1", "h2", "h3", "strong") + "{color:#163a5b}" +
    within("small") + "{color:#42566d}" + within("th", "td") + "{border-color:#a4b3c4}" +
    within(".coverage", ".status") + "{background:#fff1d2;color:#382814;border-left-color:#8a5600}" +
    within("nav a", ".report-return", ".comparison-jump") + "{color:#155789}" +
    within("nav a:focus-visible", ".report-return:focus-visible", ".comparison-jump:focus-visible", "h2:focus-visible", ".snapshot-coverage h3:focus-visible") +
    "{outline-color:#0d5ca6}";
}
const SUPPORTS_THEME_CHOICE = "selector(body:has(#report-theme-light:checked))";
// No script or stored preference: supported browsers use the radio state on this page.
// Other browsers still follow the system palette and never show inoperative controls.
export const REPORT_LIGHT_CSS = ".report-theme,.report-forced-colors-note{display:none}@media screen{body{color-scheme:dark}}" +
  "@supports " + SUPPORTS_THEME_CHOICE + "{@media screen{" +
  ".report-theme{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0 12px;padding:6px 8px;border:1px solid currentColor;min-inline-size:0}" +
  ".report-theme label{display:inline-flex;align-items:center;gap:4px}.report-theme input:focus-visible{outline:2px solid currentColor;outline-offset:2px}" +
  lightThemeCss("body:has(#report-theme-light:checked)") +
  "}@media screen and (prefers-color-scheme:light){" + lightThemeCss("body:not(:has(#report-theme-dark:checked))") +
  "}}@supports not " + SUPPORTS_THEME_CHOICE + "{@media screen and (prefers-color-scheme:light){" + lightThemeCss("body") + "}}" +
  // Forced colors override all three authored choices. Do not leave inoperative
  // radios in the tab order; explain why the user's system palette takes priority.
  "@media screen and (forced-colors:active){.report-theme{display:none}.report-forced-colors-note{display:block}}";
export function reportThemeChoice(locale = "en") {
  return '<fieldset class="report-theme"><legend>' + htmlUi(locale, "Report colors") + "</legend>" +
    [["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([id, label]) =>
      '<label><input type="radio" name="report-theme" id="report-theme-' + id + '"' + (id === "system" ? " checked" : "") +
      ">" + htmlUi(locale, label) + "</label>").join("") + '</fieldset><p class="report-forced-colors-note">' +
    htmlUi(locale, "System high-contrast colors are active; report color choices are unavailable.") + "</p>";
}
export const REPORT_THEME_CHOICE = reportThemeChoice();
// Keep printed/PDF evidence readable without background graphics or color ink.
// Ask the browser to keep each list entry together when it fits on a page.
export const REPORT_PRINT_CSS = "@media print{" +
  "@page{margin:12mm}body{color-scheme:light;max-width:none;margin:0;padding:0;background:#fff;color:#171717;font-size:11pt;orphans:2;widows:2}" +
  "main{background:transparent;border:0;border-radius:0;padding:0}h1,h2,h3,strong,small{color:inherit}h1,h2,h3,caption{break-after:avoid}" +
  "nav,.report-return{display:none}h2:focus-visible,.snapshot-coverage h3:focus-visible{outline:none}.coverage,.status{color:inherit;background:transparent;border:1px solid #555;border-left-width:3px;break-inside:avoid}" +
  "table{table-layout:fixed;max-inline-size:100%}th,td{border-color:#777;overflow-wrap:anywhere}thead{display:table-header-group}tr,li{break-inside:avoid}.score{font-size:24pt}" +
  ".comparison-finding{margin-block-end:8pt}" +
  "}";
const CHECK_LABELS = new Map([
  ["readme", "README"], ["license", "License"], ["gitignore", "Ignore rules"],
  ["package", "Package metadata"], ["tests", "Automated tests"], ["ci", "CI workflow"],
  ["project-docs", "Project documentation"], ["changelog", "Changelog"],
]);
// Use the same human labels as HTML while retaining the exact recorded ID
// for matching Markdown evidence to JSON and comparison results.
export function markdownCheckLabel(id) {
  const label = CHECK_LABELS.get(id);
  return label ? safeMarkdown(label) + " (" + safeMarkdown(id) + ")" : safeMarkdown(id);
}
export function htmlCheckLabel(id, locale = "en") {
  const label = CHECK_LABELS.get(id);
  if (!label) return htmlRaw(locale, id, "");
  return htmlUi(locale, label) + (label.toLowerCase() === id && locale === "en" ? "" : " <small>(" + htmlRaw(locale, id, "") + ")</small>");
}
function captureTimeLabel(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return null;
  const parsed = Date.parse(value);
  const canonical = Number.isFinite(parsed) && new Date(parsed).toISOString();
  if (canonical !== value && canonical !== value.replace(/Z$/, ".000Z")) return null;
  return value.replace("T", " ").replace(/Z$/, " UTC");
}
export function htmlCaptureTime(value, locale = "en") {
  const display = captureTimeLabel(value);
  return display === null ? htmlUi(locale, "not available") :
    '<time datetime="' + safeHtml(value) + '">' + safeHtml(display) + "</time>";
}
function snapshotProvenance(result, versions) {
  // The comparison's argument order is authoritative, not timestamp order.
  return [["before", "Before"], ["after", "After"]].flatMap(([side, label]) => [
    label + " snapshot captured: " + (captureTimeLabel(result[side].generatedAt) ?? "not available"),
    label + " snapshot tool version: " + safeTerminal(versions[side] ?? "not available")
  ]);
}
const REPORT_COUNT_FORMAT = new Intl.NumberFormat("en-US");
export function displayReportCount(value) {
  return Number.isSafeInteger(value) ? REPORT_COUNT_FORMAT.format(value) : String(value ?? "");
}
// Preserve recorded zero; missing or invalid coverage measurements are not zero.
export function coverageCount(value, locale = "en") {
  return Number.isSafeInteger(value) && value >= 0 ? displayReportCount(value) : htmlText(locale, "not available");
}
// Detailed coverage is authoritative for its enumerated count. Legacy
// reports without a count record may still provide a summary-only count.
// A present read count cannot exceed the recorded enumeration. Keep
// other independently recorded counters visible, but never display the
// impossible pair as a measured ratio or replace it with a fabricated zero.
function boundedPartCount(part, total, locale) {
  const consistent = !(Number.isSafeInteger(total) && total >= 0 &&
    Number.isSafeInteger(part) && part > total);
  return coverageCount(consistent ? part : undefined, locale);
}
export function reportReadCount(counts, locale = "en") {
  return boundedPartCount(counts?.filesRead, counts?.filesDiscovered, locale);
}
export function reportPassedCount(summary, locale = "en") {
  return boundedPartCount(summary.checksPassed, summary.checksTotal, locale);
}
// Missing or contradictory empty detail must not be presented as a clean list.
// Retain the recorded summary independently; do not infer counts or repair JSON.
export function findingListUnavailable(report) {
  return !Array.isArray(report.findings) ||
    (report.findings.length === 0 && Number.isSafeInteger(report.summary.findings) && report.summary.findings > 0);
}
// A slot without a readable severity cannot establish a finding record.
export function isRecordedFindingSlot(finding) {
  return finding !== null && typeof finding === "object" && !Array.isArray(finding) &&
    typeof finding.severity === "string" && finding.severity.trim().length > 0;
}
// Keep detail availability separate from the recorded aggregate check counts.
export function checkListUnavailable(report) {
  return !Array.isArray(report.checks) ||
    (report.checks.length === 0 && Number.isSafeInteger(report.summary.checksTotal) && report.summary.checksTotal > 0);
}
// A known nonnegative severity subtotal cannot exceed the recorded
// total findings. Do not repair either counter or infer absent buckets.
export function inconsistentSeverityCounts(summary) {
  const counts = ["critical", "high", "medium", "low", "info"]
    .map(key => summary.severity?.[key])
    .filter(value => Number.isSafeInteger(value) && value >= 0);
  const subtotal = counts.reduce((sum, value) => sum + value, 0);
  return !Number.isSafeInteger(subtotal) ||
    (Number.isSafeInteger(summary.findings) && summary.findings >= 0 && subtotal > summary.findings);
}
export function reportEnumeratedCount(report, locale = "en") {
  const counts = report.coverage?.counts;
  const recorded = counts !== null && typeof counts === "object" && !Array.isArray(counts);
  return coverageCount(recorded ? counts.filesDiscovered : report.summary.filesScanned, locale);
}
// Direct human renderers may receive older or malformed report objects.
// Preserve independently recorded negative results and valid point pairs,
// but never turn a truthy non-boolean or inconsistent passing score into PASS.
// A slot without a readable ID cannot establish a check identity or outcome.
export function isRecordedCheckSlot(check) {
  return check !== null && typeof check === "object" && !Array.isArray(check) &&
    typeof check.id === "string" && check.id.trim().length > 0;
}
export function recordedCheckEvidence(check, locale = "en") {
  const {points, possible, passed} = check;
  const validPoints = Number.isSafeInteger(possible) && possible >= 1 && possible <= 1000 &&
    Number.isSafeInteger(points) && points >= 0 && points <= possible;
  const status = passed === false ? "review" :
    passed === true && validPoints && points === possible ? "pass" : "unavailable";
  return {status, score: validPoints ? points + "/" + possible : htmlText(locale, "not available")};
}
export function reportReturnLink(locale = "en", early = false) {
  return '<a class="report-return' + (early ? ' report-return-early' : '') +
    '" href="#report-contents">' + htmlUi(locale, "Back to contents") + "</a>";
}
export const REPORT_RETURN_LINK = reportReturnLink();
// A long list can take many screens to traverse. Keep its return link reachable from the heading.
export function earlyReportReturnLink(itemCount, locale = "en") {
  return itemCount >= 10 ? reportReturnLink(locale, true) : "";
}
export function scrollableReportTable(id, caption, table, locale = "en") {
  const hint = "report-" + safeHtml(id) + "-scroll-help";
  return '<div class="report-table-hint" id="' + hint + '"><p>' + htmlUi(locale, "Scroll sideways if needed to read all columns (Left/Right keys).") + "</p></div>" +
    '<div class="report-table-scroll" role="region" aria-label="' + safeHtml(caption) +
    '" aria-describedby="' + hint + '" tabindex="0">' + table + "</div>";
}
const GROUPS = [
  ["introduced","Introduced"],["worsened","Worsened"],["persisting","Persisting debt"],
  ["resolved","Resolved"],["unobserved","Unobserved — resolution unconfirmed"]
];
function location(finding) { return (finding.location?.file || "repository") + (finding.location?.line ? ":" + finding.location.line : ""); }
function findingLine(value, key) {
  const finding = key === "worsened" ? value.after : value;
  const change = key === "worsened" ? value.before.severity.toUpperCase() + " → " : "";
  return change + finding.severity.toUpperCase() + " " + finding.ruleId + " " + location(finding) +
    " — " + finding.title + ". " + finding.message + " " + finding.recommendation;
}
function findingDetail(value, key, locale) {
  const finding = key === "worsened" ? value.after : value;
  const severity = (key === "worsened" ? value.before.severity.toUpperCase() + " to " : "") +
    finding.severity.toUpperCase();
  const label = key === "resolved" ? "Previous recommendation:" : "Recommendation:";
  return '<li class="comparison-finding"><p><strong>' + htmlRaw(locale, severity + " — " + finding.title) +
    "</strong></p><p><small>" + htmlRaw(locale, finding.ruleId + " · " + location(finding), "") + "</small></p>" +
    "<p>" + htmlRaw(locale, finding.message) + "</p>" +
    (finding.recommendation ? "<p><strong>" + htmlUi(locale, label) + "</strong> " + htmlRaw(locale, finding.recommendation) + "</p>" : "") + "</li>";
}
function decision(result) {
  if (!result.comparable) return "Comparison is provisional. Missing findings are unobserved, never confirmed resolved.";
  if (result.failOn === "none") return "Finding threshold is disabled (none). Existing debt remains visible. Completeness and compatibility still apply.";
  if (result.status === "fail") return "Introduced or worsened findings meet the " + result.failOn + " threshold.";
  return "No introduced or worsened findings meet the " + result.failOn + " threshold. Existing debt remains visible.";
}
// A localized interface explains the selected value without replacing its CLI code.
// Human reports explain disabled gates; machine-readable results retain their contract.
const HTML_THRESHOLD_CODES = new Set(["critical", "high", "medium", "low", "info", "none"]);
function htmlThreshold(locale, code) {
  return locale === "en" || !HTML_THRESHOLD_CODES.has(code) ? code : htmlText(locale, code) + " (" + code + ")";
}
function htmlDecision(result, locale) {
  if (!result.comparable) return htmlUi(locale, "Comparison is provisional. Missing findings are unobserved, never confirmed resolved.");
  if (result.failOn === "none") {
    return htmlUi(locale, "Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.", { threshold: result.failOn });
  }
  const key = result.status === "fail" ? "Introduced or worsened findings meet the {threshold} threshold."
    : "No introduced or worsened findings meet the {threshold} threshold. Existing debt remains visible.";
  return htmlUi(locale, key, { threshold: htmlThreshold(locale, result.failOn) });
}
function coverageLines(result) {
  const lines = [];
  for (const name of ["before","after"]) {
    const coverage = result[name].coverage;
    lines.push(name + ": " + coverageSummary(coverage));
    for (const issue of coverage.issues) lines.push("  " + issue.code + " " + issue.path);
    const limitNotice = coverageIssueLimitNotice(coverage);
    if (limitNotice) lines.push("  " + limitNotice);
  }
  return lines;
}
export function htmlCoverageIssueLimitNotice(coverage, locale) {
  const notice = coverageIssueLimitNotice(coverage);
  return notice ? '<p class="coverage-issue-limit">' + htmlUi(locale, notice) + "</p>" : "";
}
function coverageGroups(result, locale, versions) {
  const t = (key, values) => htmlUi(locale, key, values);
  return [["before", "Before snapshot"],["after", "After snapshot"]].map(([name,title]) => {
    const { coverage, generatedAt } = result[name];
    const issues = coverage.issues.length
      ? "<ul>" + coverage.issues.map((issue) => "<li>" + htmlRaw(locale, issue.code + " " + issue.path, "") + "</li>").join("") + "</ul>"
      : "<p>" + t("No coverage issues were recorded.") + "</p>";
    const summary = t(coverage.complete ? "COMPLETE" : "INCOMPLETE") + " · " +
      t("Read {read} of {discovered} enumerated files · {bytes} bytes read", {
        read: coverageCount(coverage.counts.filesRead, locale),
        discovered: coverageCount(coverage.counts.filesDiscovered, locale),
        bytes: coverageCount(coverage.counts.bytesRead, locale)
      });
    return '<div class="snapshot-coverage"><h3 id="report-coverage-' + name + '" tabindex="-1">' + t(title) + "</h3><p>" + t("Captured:") + " " + htmlCaptureTime(generatedAt, locale) +
      "</p><p>" + t("Tool version:") + ' <span class="snapshot-tool-version">' +
      (versions[name] === undefined ? t("not available") : safeHtml(versions[name])) + "</span></p><p>" + summary + "</p>" +
      earlyReportReturnLink(coverage.issues.length, locale) + issues + htmlCoverageIssueLimitNotice(coverage, locale) +
      // A reader who jumped directly to Before can return without traversing
      // the After evidence. The shared section-end link serves After.
      (name === "before" ? reportReturnLink(locale) : "") + "</div>";
  }).join("");
}
const UNOBSERVED_CHECK_NOTE = "An unobserved check has no recorded result on that side; it is not zero points.";
function hasUnobservedCheck(result) {
  return result.checks.some(check => check.before === null || check.after === null);
}
function renderText(result, versions) {
  const lines = ["VEYROST REVIEW — " + result.status.toUpperCase(),decision(result),
    "Exit code: " + result.exitCode + " · threshold: " + result.failOn,
    "Score: " + humanScoreChange(result.score),
    "Introduced " + result.counts.introduced + " · worsened " + result.counts.worsened +
      " · persisting " + result.counts.persisting + " · resolved " + result.counts.resolved + " · unobserved " + result.counts.unobserved];
  if (result.reasons.length) {
    lines.push("Reasons: " + result.reasons.map(safeTerminal).join(", "), "Why this comparison cannot pass:");
    for (const reason of result.reasons) lines.push("  " + safeTerminal(reason) + ": " + comparisonReasonHelp(reason));
  }
  lines.push("", ...snapshotProvenance(result, versions), "","Coverage:",...coverageLines(result).map(safeTerminal));
  for (const [key,title] of GROUPS) {
    lines.push("",title + " (" + result[key].length + ")" + (!result.comparable && ["introduced","worsened"].includes(key) ? " [PROVISIONAL]" : ""));
    if (!result[key].length) lines.push("  " + (key === "resolved" && !result.comparable ? decision(result) : "None observed."));
    for (const value of result[key]) lines.push("  " + safeTerminal(findingLine(value,key)));
  }
  lines.push("","Checks:" + (result.comparable ? "" : " [PROVISIONAL]"));
  if (!result.comparable) lines.push("  These check changes are provisional until both snapshots are complete and compatible.");
  if (hasUnobservedCheck(result)) lines.push("  " + UNOBSERVED_CHECK_NOTE);
  for (const check of result.checks) {
    const points = (value) => value ? value.points + "/" + value.possible + (value.passed ? " PASS" : " REVIEW") : "unobserved";
    lines.push("  " + safeTerminal(check.id) + ": " + points(check.before) + " → " + points(check.after) + " [" + check.change + "]");
  }
  lines.push("","Evidence digests detect accidental changes; they do not authenticate a scan.","");
  return lines.join("\n");
}
function renderMarkdown(result, versions) {
  const lines = ["# VEYROST review — " + result.status.toUpperCase(),"",decision(result),"",
    "**Exit code:** " + result.exitCode + " · **Threshold:** " + result.failOn,
    "**Score:** " + (result.score.provisional ? humanScoreChange(result.score) : result.score.before + " → " + result.score.after),"",
    "| Classification | Occurrences |","|---|---:|"];
  for (const [key,title] of GROUPS) {
    const label = title + (!result.comparable && ["introduced","worsened"].includes(key) ? " (provisional)" : "");
    lines.push("| " + safeMarkdown(label) + " | " + result[key].length + " |");
  }
  if (result.reasons.length) {
    lines.push("", "**Reasons:** " + result.reasons.map(safeMarkdown).join(", "), "", "**Why this comparison cannot pass:**", "");
    for (const reason of result.reasons) lines.push("- " + safeMarkdown(reason) + ": " + safeMarkdown(comparisonReasonHelp(reason)));
  }
  lines.push("", "## Snapshot provenance", "", ...snapshotProvenance(result, versions).map(line => "- " + safeMarkdown(line)), "", "## Coverage","");
  // Keep existing coverage details under their corresponding snapshot heading.
  for (const [name, title] of [["before", "Before snapshot"], ["after", "After snapshot"]]) {
    const coverage = result[name].coverage;
    lines.push("### " + title, "", safeMarkdown(coverageSummary(coverage)), "");
    if (coverage.issues.length) {
      for (const issue of coverage.issues) lines.push("- " + safeMarkdown(issue.code + " " + issue.path));
    } else lines.push("No coverage issues were recorded.");
    const limitNotice = coverageIssueLimitNotice(coverage);
    if (limitNotice) lines.push("", "> " + safeMarkdown(limitNotice));
    lines.push("");
  }
  for (const [key,title] of GROUPS) {
    lines.push("","## " + safeMarkdown(title) + (!result.comparable && ["introduced","worsened"].includes(key) ? " (provisional)" : ""),"");
    if (!result[key].length) lines.push(key === "resolved" && !result.comparable ? "> " + safeMarkdown(decision(result)) : "None observed.");
    for (const value of result[key]) lines.push("- " + safeMarkdown(findingLine(value,key)));
  }
  lines.push("", "## Check changes" + (result.comparable ? "" : " (provisional)"), "");
  if (!result.comparable) lines.push("> These check changes are provisional until both snapshots are complete and compatible.", "");
  if (hasUnobservedCheck(result)) lines.push("> " + UNOBSERVED_CHECK_NOTE, "");
  lines.push("| Check | Before | After | Change |", "|---|---:|---:|---|");
  for (const check of result.checks) {
    const points = (value) => value ? value.points + "/" + value.possible + (value.passed ? " PASS" : " REVIEW") : "unobserved";
    lines.push("| " + markdownCheckLabel(check.id) + " | " + points(check.before) + " | " + points(check.after) + " | " + check.change + " |");
  }
  lines.push("","Evidence digests detect accidental changes; they do not authenticate a scan.","");
  return lines.join("\n");
}
function htmlScoreSummary(score, locale) {
  const t = (key, values) => htmlUi(locale, key, values);
  const label = score.provisional ? "Observed scores (provisional)" : "Health score";
  const points = Math.abs(score.delta);
  const change = score.provisional ? t("This is not a verified score change.")
    : score.delta === 0 ? t("No change.")
    : t((score.delta > 0 ? "Increased by " : "Decreased by ") + "{points}" + (points === 1 ? " point." : " points."), { points });
  return '<p class="score-change"><strong>' + t(label) + ":</strong> " +
    t("Before {before}/100; after {after}/100.", { before: score.before, after: score.after }) + " " + change + "</p>";
}
const COMPARISON_REASON_HELP = new Map([
  ["BEFORE_INCOMPLETE", "The before snapshot is incomplete. Check its coverage issues and capture the original baseline again."],
  ["AFTER_INCOMPLETE", "The after snapshot is incomplete. Check its coverage issues and capture the candidate again."],
  ["POLICY_MISMATCH", "The scan policies differ. Capture the baseline and candidate with the same scan rules and scope."],
  ["TOOL_VERSION_MISMATCH", "The snapshots use different tool versions. Capture both with the same version."],
  ["CHECK_POLICY_MISMATCH", "The health checks or their weights differ. Capture both snapshots using the same check set and weights."],
]);
// One reason-to-recovery mapping for all detailed presentations. The
// decision, reason codes and aggregate/machine output remain unchanged.
function comparisonReasonHelp(reason) {
  return COMPARISON_REASON_HELP.get(reason) ?? "Unrecognized comparison reason.";
}
function htmlReasons(reasons, locale) {
  if (!reasons.length) return "";
  return '<p><strong>' + htmlUi(locale, "Why this comparison cannot pass:") + '</strong></p><ul class="comparison-reasons">' +
    reasons.map((reason) => "<li>" + htmlUi(locale, comparisonReasonHelp(reason)) +
      " <code>" + htmlRaw(locale, reason, "") + "</code></li>").join("") + "</ul>";
}
// The comparison title includes the localized canonical gate result. At an
// enlarged browser default on a short, narrow display, the normal 2em title
// and inherited line height can hide the result itself below the first screen.
// Retain hierarchy above both the chosen body size and the compact h2; leave
// normal-width text, print, source reports and every status string unchanged.
const COMPARISON_TITLE_CSS = "@media screen and (max-width:480px) and (max-width:calc(24em - 80px)){h1{font-size:max(32px,1.4rem);line-height:1.2;margin-block:.4em .25em}}";
// The occurrence overview contains only a classification and its count, so
// do not force it into the wider check-table scroll layout at enlarged text.
// Wrap the classification, retain native headers and keep the numeric value
// together. The hidden hint's existing accessibility association stays empty.
const OVERVIEW_REGION = "#report-occurrences-scroll-help + .report-table-scroll";
const COMPARISON_OVERVIEW_CSS = "@media screen and (max-width:calc(24em - 80px)){" +
  "#report-occurrences-scroll-help > p{display:none}" + OVERVIEW_REGION + "{display:contents}" +
  OVERVIEW_REGION + " table{min-width:0;width:100%}" +
  OVERVIEW_REGION + " caption{position:static;max-inline-size:none;overflow-wrap:anywhere}" +
  OVERVIEW_REGION + " th," + OVERVIEW_REGION + " td{overflow-wrap:anywhere}" +
  OVERVIEW_REGION + " thead th:last-child{min-inline-size:4ch}" +
  OVERVIEW_REGION + " td{width:1%;white-space:nowrap}}" +
  // At still more constrained text sizes allow an exceptionally long number
  // to wrap rather than cause horizontal page overflow.
  "@media screen and (max-width:9em){" + OVERVIEW_REGION + " thead th:last-child{min-inline-size:0}" +
  OVERVIEW_REGION + " td{width:min(35%,6ch);white-space:normal}}";
// Both the advisory and the final evidence must stay readable in print. Ask
// the browser to keep the closing note together with the preceding table row
// rather than leaving the note alone on an otherwise empty final page.
const COMPARISON_ADVISORY_PRINT_CSS = "@media print{main > p:last-child{break-before:avoid;break-inside:avoid}}";
function renderHtml(result, locale, versions) {
  const t = (key, values) => htmlUi(locale, key, values);
  const displayStatus = locale === "en" ? result.status.toUpperCase() : htmlText(locale, result.status.toUpperCase());
  const title = t("VEYROST review — {status}", { status: displayStatus });
  // The original localized title is already escaped. Add only invisible
  // line-break opportunities around canonical CJK status punctuation; keep
  // the exact accessible name because some browsers insert spaces at wbr.
  const titleBreak = '<wbr class="report-title-break">';
  const titleMarkup = ["zh", "ja"].includes(locale)
    ? title.replace(/（([A-Z]+)）$/u, titleBreak + "（" + titleBreak + "$1" + titleBreak + "）")
    : title;
  const titleName = titleMarkup === title ? "" : ' aria-label="' + title + '"';
  const summary = GROUPS.map(([key,title]) => {
    const label = t(title) + (!result.comparable && ["introduced","worsened"].includes(key) ? t(" (provisional)") : "");
    const count = result[key].length;
    const heading = count ? '<a class="comparison-jump" href="#report-' + key + '">' + label + "</a>" : label;
    return '<tr><th scope="row">' + heading + "</th><td>" + count + "</td></tr>";
  }).join("");
  const links = [["coverage","Coverage"], ["coverage-before","Before snapshot"], ["coverage-after","After snapshot"], ...GROUPS, ["checks","Check changes"]].map(([key,title]) =>
     '<li><a href="#report-' + key + '">' + t(title) + "</a></li>").join("");
  const back = reportReturnLink(locale);
  const sections = GROUPS.map(([key,title]) => '<section><h2 id="report-' + key + '" tabindex="-1">' + t(title) +
    (!result.comparable && ["introduced","worsened"].includes(key) ? t(" (provisional)") : "") +
    "</h2>" + earlyReportReturnLink(result[key].length, locale) +
    (result[key].length ? "<ul>" + result[key].map((value) => findingDetail(value, key, locale)).join("") + "</ul>" : "<p>" + (key === "resolved" && !result.comparable ? htmlDecision(result, locale) : t("None observed.")) + "</p>") + back + "</section>").join("");
  const checks = result.checks.map((check) => {
    const points = (value) => value ? value.points + "/" + value.possible + " " + (locale === "en" ? (value.passed ? "PASS" : "REVIEW") : t(value.passed ? "Passed" : "Review")) : t("unobserved");
    return "<tr><th scope=\"row\">" + htmlCheckLabel(check.id, locale) + "</th><td>" + points(check.before) + "</td><td>" + points(check.after) + "</td><td>" + t(check.change) + "</td></tr>";
  }).join("");
  const checkConfidence = result.comparable ? "" :
    '<p id="report-check-confidence" class="status">' + t("These check changes are provisional until both snapshots are complete and compatible.") + "</p>";
  const unobservedCheck = hasUnobservedCheck(result);
  const checkAbsence = unobservedCheck
    ? '<p id="report-check-absence">' + t(UNOBSERVED_CHECK_NOTE) + "</p>" : "";
  const checkDescription = [result.comparable ? "" : "report-check-confidence",
    unobservedCheck ? "report-check-absence" : ""].filter(Boolean).join(" ");
  const checkTable = checkDescription ? '<table aria-describedby="' + checkDescription + '">' : "<table>";
  return "<!doctype html><html lang=\"" + safeHtml(htmlDocumentLanguage(locale)) + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    "<title>" + t("VEYROST review — {status}", { status: locale === "en" ? result.status : displayStatus }) + "</title><style>" +
    "body{font:1rem/1.6 system-ui,sans-serif;background:#0b1020;color:#e8edf7;margin:auto;max-width:1000px;padding:24px}main{padding:24px;border:1px solid #536680;border-radius:16px}" +
    "h1,h2{color:#9de6ff}.status{border-left:6px solid #ffcb76;padding:12px;background:#18243a}table{width:100%;border-collapse:collapse}caption{text-align:left;font-weight:600;padding:8px}th,td{text-align:left;padding:8px;border-bottom:1px solid #536680}" +
    "li,p,td,th{overflow-wrap:anywhere}section{margin-top:32px}small{color:#c1cde0}" +
    ".comparison-finding{margin-block:0 16px}.comparison-finding p{margin:0 0 4px}" +
    "nav ul{display:flex;flex-wrap:wrap;gap:8px 20px;padding:0;list-style:none}nav a,.report-return,.comparison-jump{color:#9de6ff;text-underline-offset:.18em}" +
    "nav a:focus-visible,.report-return:focus-visible,.comparison-jump:focus-visible,h2:focus-visible,.snapshot-coverage h3:focus-visible{outline:2px solid #ffcb76;outline-offset:3px}@media(prefers-reduced-motion:reduce){*{animation:none}}" +
    REPORT_NARROW_CSS + "@media screen{.snapshot-coverage h3[tabindex=\"-1\"]{scroll-margin-block-start:8px}}" + COMPARISON_TITLE_CSS + COMPARISON_OVERVIEW_CSS + REPORT_LIGHT_CSS + REPORT_PRINT_CSS + COMPARISON_ADVISORY_PRINT_CSS + "@media print{.snapshot-coverage h3{break-after:avoid}.comparison-jump{color:inherit;text-decoration:none}}" + htmlLocaleFontCss(locale) + "</style></head><body><main><h1" + titleName + ">" + titleMarkup + "</h1>" +
    "<p class=\"status\">" + htmlDecision(result, locale) + "</p><p>" + t("Exit {exit} · threshold {threshold}", { exit: result.exitCode, threshold: htmlThreshold(locale, result.failOn) }) +
    "</p>" + htmlScoreSummary(result.score, locale) +
    htmlReasons(result.reasons, locale) + (locale === "en" ? "" : '<p class="report-source-language">' + t("Raw findings, messages and identifiers remain in their original language.") + "</p>") +
    '<nav aria-label="' + t("Report contents") + '"><h2 id="report-contents" tabindex="-1">' + t("In this report") + '</h2><ul>' + links + "</ul></nav>" +
    reportThemeChoice(locale) +
    scrollableReportTable("occurrences", htmlText(locale, "Finding occurrences"), "<table><caption>" + t("Finding occurrences") + "</caption><thead><tr><th scope=\"col\">" + t("Classification") + "</th><th scope=\"col\">" + t("Count") + "</th></tr></thead><tbody>" + summary + "</tbody></table>", locale) +
    '<h2 id="report-coverage" tabindex="-1">' + t("Coverage") + '</h2>' +
    earlyReportReturnLink(result.before.coverage.issues.length + result.after.coverage.issues.length, locale) +
    coverageGroups(result, locale, versions) + back + sections +
    '<h2 id="report-checks" tabindex="-1">' + t("Check changes") + (result.comparable ? "" : t(" (provisional)")) + "</h2>" +
    checkConfidence + checkAbsence + scrollableReportTable("checks", htmlText(locale, "Before and after check results"), checkTable +
    '<caption>' + t("Before and after check results") + '</caption><thead><tr><th scope="col">' + t("Check") + '</th>' +
    "<th scope=\"col\">" + t("Before") + "</th><th scope=\"col\">" + t("After") + "</th><th scope=\"col\">" + t("Change") + "</th></tr></thead><tbody>" + checks +
    "</tbody></table>", locale) + back + "<p><small>" + t("Generated locally. Evidence digests detect accidental changes; they do not authenticate a scan. Scores are advisory.") + "</small></p></main></body></html>\n";
}
// Capture versions are presentation-only metadata; do not change the comparison JSON contract.
export function renderComparison(result, format = "text", locale = "en", versions = {}) {
  if (format === "json") return JSON.stringify(result,null,2) + "\n";
  if (format === "markdown" || format === "md") return renderMarkdown(result, versions);
  if (format === "html") return renderHtml(result, locale, versions);
  if (format === "summary") return renderTextSummary(result, decision(result));
  if (format === "summary-json") return renderJsonSummary(result);
  if (format === "text" || format === "terminal") return renderText(result, versions);
  throw new TypeError("Unsupported comparison format.");
}
