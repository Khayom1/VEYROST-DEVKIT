import assert from "node:assert/strict";
import test from "node:test";
import { renderMarkdown } from "../src/markdown-report.js";

const report = {
  tool: "VEYROST-DEVKIT", generatedAt: "2026-12-28T00:00:00Z",
  summary: {score: 80, grade: "B", filesScanned: 1, checksPassed: 1, checksTotal: 2, findings: 1},
  checks: [],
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
    const recovery = steps.indexOf("Resolve coverage issues and scan again before using a gate.");
    const recommendation = steps.indexOf("1. **Finding 1:** Read the guide.");
    assert.ok(recovery >= 0 && recommendation > recovery);
    assert.equal(steps.match(/Resolve coverage issues/g)?.length, 1);
    const noActions = nextSteps({...report, findings: [], coverage: meta});
    assert.match(noActions, /Resolve coverage issues and scan again before using a gate/);
    assert.doesNotMatch(noActions, /Keep checks passing/);
  }
});

test("complete coverage retains existing recommendation and clean-report guidance", () => {
  const complete = {...coverage, complete: true, issues: []};
  const steps = nextSteps({...report, coverage: complete});
  assert.match(steps, /1\. \*\*Finding 1:\*\* Read the guide\./);
  assert.doesNotMatch(steps, /Resolve coverage issues/);
  assert.match(nextSteps({...report, coverage: complete, findings: []}), /Keep checks passing/);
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
