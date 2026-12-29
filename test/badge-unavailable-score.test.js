import test from "node:test";
import assert from "node:assert/strict";
import { renderBadge } from "../src/badge.js";

test("badge never converts unavailable scores into an accessible zero", () => {
  for (const coverage of [undefined, {complete:false, issues:[]}, {complete:true, issues:[]}]) {
    for (const score of [null, undefined, NaN, Infinity, -Infinity, "", "88", false]) {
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

test("recorded zero and the existing bounded finite score remain supported", () => {
  const badge = renderBadge(0, "F", {complete:true, issues:[]});
  assert.match(badge, /aria-label="Repository health 0\/100, grade F"/);
  assert.match(badge, />0\/100 F<\/text>/);
  assert.match(renderBadge(140, "A"), /100\/100/);
});
