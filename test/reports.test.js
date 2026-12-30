import test from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../src/markdown-report.js";
import { renderHtml } from "../src/html-report.js";
import { renderSvg } from "../src/svg-report.js";
import { renderBadge } from "../src/badge.js";
const sample={tool:"VEYROST-DEVKIT",generatedAt:"2026-11-11T10:00:00Z",summary:{score:88,grade:"B",label:"Good",filesScanned:12,checksPassed:4,checksTotal:5,findings:1},
  checks:[{id:"readme",passed:true,points:15,possible:15}],findings:[{severity:"low",title:"Review <title>",message:"Unsafe & unusual",location:{file:"src/a.js",line:3},recommendation:"Review it."}]};
test("Markdown renderer includes score and recommendations",()=>{
  const output=renderMarkdown(sample);
  assert.match(output,/88\/100/);
  assert.match(output,/Review it/);
});
test("HTML renderer escapes untrusted report text",()=>{
  const output=renderHtml(sample);
  assert.match(output,/Review &lt;title&gt;/);
  assert.match(output,/Unsafe &amp; unusual/);
});
test("scan HTML exposes the capture time as a readable UTC timestamp", () => {
  const html = renderHtml({ ...sample, generatedAt: "2026-11-11T10:00:00.123Z" });
  assert.match(html, /Captured: <time datetime="2026-11-11T10:00:00\.123Z">2026-11-11 10:00:00\.123 UTC<\/time>/);
  const invalid = renderHtml({ ...sample, generatedAt: "2026-02-30T10:00:00Z" });
  assert.match(invalid, /Captured: not available/);
  assert.doesNotMatch(invalid, /<time datetime=/);
});
test("HTML keeps a readable recommendation with its finding, but no blank label",()=>{
  const first = { ...sample.findings[0], recommendation: "Read <draft> & revise the guide." };
  const second = { ...sample.findings[0], title: "Information only", recommendation: null };
  const output = renderHtml({ ...sample, findings: [first, second] });
  const renderedFindings = output.match(/<ul aria-describedby="report-findings-coverage"><li><strong>LOW — Review[^]*?<\/ul>/)[0];
  assert.match(renderedFindings, /<p><strong>Recommendation:<\/strong> Read &lt;draft&gt; &amp; revise the guide\.<\/p><\/li>/);
  assert.equal((renderedFindings.match(/Recommendation:/g) ?? []).length, 1);
});
test("SVG report and badge contain accessible labels and bounded values",()=>{
  const complete = { complete: true, issues: [] };
  const svg = renderSvg({ ...sample, coverage: complete });
  assert.match(svg, /role="img" aria-labelledby="title" aria-describedby="desc"/);
  assert.match(svg, /<title id="title">VEYROST-DEVKIT health score<\/title><desc id="desc">Repository health score 88 out of 100, grade B\. Captured UTC: 2026-11-11T10:00:00\.000Z · Tool version: not available\. Files enumerated: 12\. Files read: not available\. Checks passed: 4 of 5\. Generated locally\.<\/desc>/);
  const incomplete = renderSvg(sample);
  assert.match(incomplete, /<title id="title">Unknown coverage: VEYROST-DEVKIT health scorecard<\/title>/);
  assert.match(incomplete, /<desc id="desc">UNKNOWN coverage\. Provisional observed score 88 out of 100\. No verified grade was assigned\. Captured UTC: 2026-11-11T10:00:00\.000Z · Tool version: not available\. Files enumerated: 12\. Files read: not available\. Checks passed: 4 of 5\. Generated locally\.<\/desc>/);
  assert.match(renderBadge(140,"A"),/recorded score not available/);
});

test("SVG paints progress only for a positive, complete score", () => {
  const complete = { complete: true, issues: [] };
  const partial = { complete: false, issues: [{ code: "LIMIT", path: "notes.md" }] };
  const zero = renderSvg({ ...sample, summary: { ...sample.summary, score: 0 }, coverage: complete });
  const withheld = renderSvg({ ...sample, coverage: partial });
  const earned = renderSvg({ ...sample, coverage: complete });
  const arc = (svg) => svg.match(/<circle[^>]*class="score-arc"[^>]*>/)[0];
  assert.match(arc(zero), /visibility="hidden"/);
  assert.match(arc(withheld), /visibility="hidden"/);
  assert.doesNotMatch(arc(earned), /visibility="hidden"/);
  assert.match(zero, /Repository health score 0 out of 100/);
  assert.match(withheld, /INCOMPLETE scan. Provisional observed score 88 out of 100/);
  assert.match(earned, /Repository health score 88 out of 100/);
});

test("standalone SVG retains intrinsic dimensions and a readable small-screen status label", () => {
  const svg = renderSvg({ ...sample, coverage: { complete: true, issues: [] } });
  assert.match(svg, /<svg[^>]*width="960" height="540" viewBox="0 0 960 540"/);
  assert.match(svg, /svg:root\{max-width:100%;height:auto\}/);
  assert.match(svg, /\.score-status-label\{font-size:42px;font-weight:600\}/);
  assert.match(svg, /<text class="score-status-label"[^>]*>Good<\/text>/);
  assert.match(renderSvg(sample), /<text class="score-status-label"[^>]*>UNKNOWN COVERAGE<\/text>/);
});

test("scorecard and badge distinguish unknown coverage from confirmed partial coverage", () => {
  const cases = [
    [undefined, "UNKNOWN"],
    [{complete:false,issues:[{code:"LIMIT"}]}, "INCOMPLETE"],
    [{complete:true,issues:[]}, "COMPLETE"]
  ];
  for (const [coverage, status] of cases) {
    const svg = renderSvg({...sample, coverage});
    const badge = renderBadge(sample.summary.score, sample.summary.grade, coverage);
    if (status === "COMPLETE") {
      assert.match(badge, /88\/100 B<\/text>/);
      assert.match(svg, /Repository health score 88 out of 100, grade B/);
    } else {
      const label = status === "UNKNOWN" ? "UNKNOWN COVERAGE" : "INCOMPLETE SCAN";
      assert.match(svg, new RegExp('<text class="score-status-label"[^>]*>'+label+'</text>'));
      assert.match(svg, /No verified grade was assigned/);
      assert.match(badge, new RegExp('aria-label="'+status+' coverage, provisional observed score 88/100"'));
      assert.match(badge, new RegExp('>'+status+'</text>'));
      assert.doesNotMatch(badge, /88\/100 B/);
    }
  }
});

test("SVG coverage footer distinguishes recorded reads, zero and unavailable",()=>{
  for(const [read,label] of [[5,"5"],[0,"0"],[undefined,"not available"],[null,"not available"],[-1,"not available"],["5","not available"]]){
    const report={...sample,coverage:{complete:false,issues:[{code:"LIMIT"}],counts:{filesRead:read,filesDiscovered:12}}};
    const svg=renderSvg(report);
    assert.ok(svg.includes(label+"/12 FILES READ"));
    assert.ok(svg.includes("Files enumerated: 12. Files read: "+label+"."));
    assert.match(svg,/No verified grade was assigned/);
  }
});

test("SVG uses one source for file counts and clearly labels legacy enumeration",()=>{
  const cases=[
    [{filesRead:2,filesDiscovered:3},"2/3 FILES READ","Files enumerated: 3. Files read: 2."],
    [{filesRead:0},"0/not available FILES READ","Files enumerated: not available. Files read: 0."],
    [{filesDiscovered:3},"not available/3 FILES READ","Files enumerated: 3. Files read: not available."],
    [undefined,"12 FILES ENUMERATED","Files enumerated: 12. Files read: not available."],
    [[],"12 FILES ENUMERATED","Files enumerated: 12. Files read: not available."]
  ];
  for(const [counts,footer,description] of cases){
    const report={...sample,coverage:{complete:false,issues:[],counts}};
    const before=JSON.stringify(report);
    const svg=renderSvg(report);
    assert.ok(svg.includes(footer),footer);
    assert.ok(svg.includes(description),description);
    assert.doesNotMatch(svg,/2\/12 FILES READ/);
    assert.match(svg,/No verified grade was assigned/);
    assert.equal(JSON.stringify(report),before);
  }
});
