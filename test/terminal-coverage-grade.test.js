import test from "node:test";
import assert from "node:assert/strict";
import { formatTerminal } from "../src/report.js";

const fixture = {
  tool: "VEYROST-DEVKIT", generatedAt: "2026-12-28T00:00:00.000Z",
  summary: { score: 88, grade: "B", filesScanned: 12, findings: 0 },
  checks: [], findings: []
};
const counts = { filesRead: 12, bytesRead: 120 };
const issue = { code: "LIMIT", path: "example.txt" };

test("terminal score with unknown coverage withholds an unverified letter grade", () => {
  const report = formatTerminal(fixture);
  assert.match(report, /INCOMPLETE \/ UNKNOWN coverage/);
  assert.match(report, /Observed score \(provisional\): 88\/100 \(grade not verified\)/);
  assert.doesNotMatch(report, /Grade B/);
});

test("terminal score with known incomplete or contradictory coverage withholds a grade", () => {
  for (const complete of [false, true]) {
    const report = formatTerminal({...fixture, coverage:{complete, counts, issues:[issue]}});
    assert.match(report, /INCOMPLETE:/);
    assert.match(report, /Observed score \(provisional\): 88\/100 \(grade not verified\)/);
    assert.match(report, /COVERAGE LIMIT example\.txt/);
    assert.doesNotMatch(report, /Grade B/);
  }
});

test("verified complete terminal report retains its previous score and letter grade", () => {
  const report = formatTerminal({...fixture, coverage:{complete:true, counts, issues:[]}});
  assert.match(report, /COMPLETE for the declared scan policy/);
  assert.match(report, /Health score: 88\/100 \(Grade B\)/);
  assert.doesNotMatch(report, /grade not verified/);
});
