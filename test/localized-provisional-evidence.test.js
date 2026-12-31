import assert from "node:assert/strict";
import test from "node:test";
import { renderSnapshotInspection, renderSnapshotInspectionMarkdown } from "../src/review-inspect.js";
import { renderComparison, safeMarkdown } from "../src/review-render.js";
import { coverageIssueLimitNotice } from "../src/review-summary.js";
import { REVIEW_LOCALES, reviewText } from "../src/review-locale.js";

test("localized compact human output preserves provisional grade and capped evidence semantics", () => {
  const coverage = {complete:false, counts:{filesRead:1,filesDiscovered:4,bytesRead:21},
    issues:[{code:"MAX_ISSUES"}]};
  const snapshot={report:{generatedAt:"2026-12-30T00:00:00.000Z",tool:"VEYROST-DEVKIT",version:"0.3.0",
    coverage,summary:{score:92,grade:"A",findings:2}}};
  const result={status:"incomplete",comparable:false,exitCode:4,failOn:"none",
    score:{before:92,after:88,delta:-4,provisional:true},
    counts:{introduced:0,worsened:0,persisting:2,resolved:0,unobserved:0},
    reasons:["BEFORE_INCOMPLETE","AFTER_INCOMPLETE"],
    before:{coverage},after:{coverage}};
  const original=JSON.stringify({snapshot,result});
  for (const locale of REVIEW_LOCALES) {
    const inspection=renderSnapshotInspection(snapshot,false,locale);
    assert.ok(inspection.includes("92/100"));
    assert.ok(inspection.includes("[PROVISIONAL]"));
    assert.ok(!inspection.includes("/100 (A)"),locale);
    const markdownInspection=renderSnapshotInspectionMarkdown(snapshot,locale);
    assert.ok(markdownInspection.includes(safeMarkdown("[PROVISIONAL]")));
    const summary=renderComparison(result,"summary",locale);
    const markdown=renderComparison(result,"summary-md",locale);
    assert.ok(summary.includes("92 → 88 [PROVISIONAL]"));
    assert.ok(!summary.includes("(-4)"),locale);
    assert.ok(summary.includes(reviewText(locale,"This is not a verified score change.")));
    const notice=reviewText(locale,coverageIssueLimitNotice(coverage));
    assert.equal(summary.split(notice).length,3,locale);
    assert.equal(markdown.split(safeMarkdown(notice)).length,3,locale);
    assert.ok(markdown.includes("## "+safeMarkdown(reviewText(locale,"Coverage"))));
    const coverageSection=markdown.split("## "+safeMarkdown(reviewText(locale,"Coverage")))[1];
    assert.ok(coverageSection.includes(safeMarkdown(notice)),locale);
  }
  assert.equal(JSON.stringify({snapshot,result}),original);
});
