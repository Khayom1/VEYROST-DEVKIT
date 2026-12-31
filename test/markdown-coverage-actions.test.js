import assert from "node:assert/strict";
import test from "node:test";
import { renderMarkdown } from "../src/markdown-report.js";

const report = {
  tool: "VEYROST-DEVKIT", generatedAt: "2026-12-28T00:00:00Z",
  summary: {score: 80, grade: "B", filesScanned: 1, checksPassed: 1, checksTotal: 2, findings: 1},
  checks: [{id:"readme",passed:true,points:1,possible:1},{id:"license",passed:false,points:0,possible:1}],
  findings: [{severity: "info", title: "Example", message: "Ordinary note.", recommendation: "Read the guide."}],
};
const coverage = {complete: false, counts: {filesRead: 1, bytesRead: 12},
  issues: [{code: "fixture", path: "fixture.txt"}]};

function nextSteps(value) {
  return renderMarkdown(value).split("## Next steps\n")[1].split("\n---")[0];
}

test("incomplete and unknown coverage put recovery before available recommendations", () => {
  for (const meta of [undefined, coverage]) {
    const steps = nextSteps({...report, coverage: meta});
    const guidance = meta === undefined
      ? "Capture fresh evidence with recorded coverage before using a gate."
      : "Resolve coverage issues and scan again before using a gate.";
    const recovery = steps.indexOf(guidance);
    const recommendation = steps.indexOf("1. **Finding 1:** Read the guide.");
    assert.ok(recovery >= 0 && recommendation > recovery);
    assert.equal(steps.split(guidance).length, 2);
    const noActions = nextSteps({...report, summary: {...report.summary, findings: 0}, findings: [], coverage: meta});
    assert.ok(noActions.includes(guidance));
    assert.ok(!steps.includes(meta === undefined ? "Resolve coverage issues" : "Capture fresh evidence"));
    assert.ok(!noActions.includes(meta === undefined ? "Resolve coverage issues" : "Capture fresh evidence"));
    assert.doesNotMatch(noActions, /Keep checks passing/);
  }
});

test("complete coverage retains existing recommendation and clean-report guidance", () => {
  const complete = {...coverage, complete: true, issues: []};
  const steps = nextSteps({...report, coverage: complete});
  assert.match(steps, /1\. \*\*Finding 1:\*\* Read the guide\./);
  assert.doesNotMatch(steps, /Resolve coverage issues|Capture fresh evidence/);
  assert.match(nextSteps({...report, summary: {...report.summary, findings: 0}, coverage: complete, findings: []}), /Keep checks passing/);
});

test("observed findings without a recommendation still invite review", () => {
  const complete = {...coverage, complete: true, issues: []};
  const findings = [{severity: "info", title: "Example", message: "Ordinary note."}];
  const steps = nextSteps({...report, coverage: complete, findings});
  assert.match(steps, /Review the observed findings; no specific recommendations were recorded\./);
  assert.doesNotMatch(steps, /Keep checks passing/);
  const incomplete = nextSteps({...report, coverage, findings});
  assert.match(incomplete, /Resolve coverage issues/);
  assert.match(incomplete, /Review the observed findings/);
});

test("direct Markdown section links retain the coverage context of observed evidence", () => {
  for(const [meta,label] of [
    [undefined,"Coverage unknown"],
    [coverage,"Coverage incomplete"],
    [{...coverage,complete:true},"Coverage incomplete"]
  ]) {
    const markdown=renderMarkdown({...report,coverage:meta});
    const warning="> "+label+"; only recorded checks and findings are shown.";
    const checks=markdown.split("## Checks\n\n")[1].split("## Findings")[0];
    const findings=markdown.split("## Findings\n\n")[1].split("## Next steps")[0];
    assert.ok(checks.startsWith(warning+"\n\n"));
    assert.ok(findings.startsWith(warning+"\n\n"));
    assert.match(findings,/Ordinary note\./);
  }
  const complete=renderMarkdown({...report,coverage:{...coverage,complete:true,issues:[]}});
  assert.doesNotMatch(complete,/only recorded checks and findings are shown/);
  assert.match(complete,/## Checks\n\n\| Check/);
  assert.match(complete,/## Findings\n\n1\./);
});
