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
