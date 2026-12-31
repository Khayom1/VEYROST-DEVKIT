import test from "node:test";
import assert from "node:assert/strict";
import { formatTerminal } from "../src/report.js";

const report = {
  tool: "VEYROST-DEVKIT",
  summary: { score: 80, grade: "B", filesScanned: 1500, findings: 0 },
  checks: [], findings: []
};

test("terminal coverage identifies read versus enumerated files and recorded issues", () => {
  const text = formatTerminal({...report, coverage: {
    complete: false,
    counts: {filesRead: 1234, filesDiscovered: 1500, bytesRead: 120000},
    issues: [{code: "LIMIT", path: "example.txt"}]
  }});
  assert.match(text, /Read 1,234 of 1,500 enumerated files · 120,000 bytes read/);
  assert.match(text, /COVERAGE LIMIT example\.txt/);
  assert.doesNotMatch(text, /No coverage issues were recorded/);
});

test("terminal coverage does not invent a zero or render missing counts as undefined", () => {
  const text = formatTerminal({...report, coverage: {
    complete: false, counts: {filesRead: 0, filesDiscovered: -1}, issues: []
  }});
  assert.match(text, /Read 0 of not available enumerated files · not available bytes read/);
  assert.match(text, /No coverage issues were recorded/);
  assert.match(text, /INCOMPLETE/);
  assert.doesNotMatch(text, /undefined|NaN/);
});

test("terminal retains recorded zero counts for an empty complete report", () => {
  const text = formatTerminal({...report, summary: {...report.summary, filesScanned: 0}, coverage: {
    complete: true, counts: {filesRead: 0, filesDiscovered: 0, bytesRead: 0}, issues: []
  }});
  assert.match(text, /Read 0 of 0 enumerated files · 0 bytes read/);
  assert.match(text, /No coverage issues were recorded/);
});

test("terminal retains evidence and an honest recovery action when issue metadata is malformed", () => {
  const claims = {complete: true, counts: {filesRead: 1, filesDiscovered: 1, bytesRead: 8}};
  for (const issues of [undefined, null, "private-marker", {}, 0, false, [null], [{code:"private-marker"}]]) {
    const source = {...report, coverage: {...claims, issues}};
    const original = JSON.stringify(source);
    const text = formatTerminal(source);
    assert.match(text, /INCOMPLETE/);
    assert.match(text, /Coverage issue list unavailable or incomplete/);
    assert.match(text, /Capture fresh evidence with recorded coverage before using a gate/);
    assert.match(text, /grade not verified/);
    assert.doesNotMatch(text, /No coverage issues were recorded|private-marker|undefined/);
    assert.equal(JSON.stringify(source), original);
  }
});

test("terminal displays readable recorded issues and the truncation notice in a mixed list", () => {
  const source = {...report, coverage: {complete: false,
    counts: {filesRead: 1, filesDiscovered: 3, bytesRead: 8},
    issues: [null, {code:"LIMIT", path:"fixture.txt"}, {code:"MAX_ISSUES", path:"other.txt"}, "private-marker"]}};
  const original = JSON.stringify(source);
  const text = formatTerminal(source);
  assert.match(text, /Coverage issue list unavailable or incomplete/);
  assert.match(text, /COVERAGE LIMIT fixture\.txt/);
  assert.match(text, /number of omitted issues is not recorded/);
  assert.match(text, /Capture fresh evidence with recorded coverage before using a gate/);
  assert.doesNotMatch(text, /No coverage issues were recorded|private-marker/);
  assert.equal(JSON.stringify(source), original);
});
