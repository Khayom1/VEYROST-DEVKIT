import test from "node:test";
import assert from "node:assert/strict";
import { renderBadge } from "../src/badge.js";

test("badge never converts unavailable or out-of-range scores into a measured score", () => {
  for (const coverage of [undefined, {complete:false, issues:[]}, {complete:true, issues:[]}]) {
    for (const score of [null, undefined, NaN, Infinity, -Infinity, "", "88", false, -1, 101, 140]) {
      const badge = renderBadge(score, "F", coverage);
      const label = badge.match(/aria-label="([^"]+)"/)[1];
      assert.match(label, /score (?:is )?not available/i);
      assert.doesNotMatch(label, /\d+\/100|grade F/);
      assert.doesNotMatch(badge, /0\/100|88\/100/);
      assert.match(badge, coverage?.complete ? />UNAVAILABLE<\/text>/ :
        coverage ? />INCOMPLETE<\/text>/ : />UNKNOWN<\/text>/);
    }
  }
});

test("recorded zero and 100 remain valid, with familiar rounding for valid fractional scores", () => {
  const badge = renderBadge(0, "F", {complete:true, issues:[]});
  assert.match(badge, /aria-label="Repository health 0\/100, grade F"/);
  assert.match(badge, />0\/100 F<\/text>/);
  assert.match(renderBadge(100, "A", {complete:true, issues:[]}), />100\/100 A<\/text>/);
  assert.match(renderBadge(88.4, "B", {complete:true, issues:[]}), />88\/100 B<\/text>/);
});
