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

test("badge retains a visible outline, heading separation and text in forced colors", () => {
  for (const coverage of [{complete:true,issues:[]}, {complete:false,issues:[]}, undefined]) {
    const badge = renderBadge(80, "B", coverage);
    assert.match(badge, /@media\(forced-colors:active\)\{\.badge-base,\.badge-heading\{fill:Canvas\}\.badge-divider,\.badge-border\{display:inline;stroke:CanvasText\}text\{fill:CanvasText\}\}/);
    assert.match(badge, /<rect class="badge-border" x="\.5" y="\.5" width="259" height="31" rx="6\.5" fill="none" display="none"\/>/);
    assert.match(badge, /<path class="badge-divider" d="M112 1V31" fill="none" display="none"\/>/);
    assert.match(badge, /role="img" aria-label="[^"]+"/);
    assert.match(badge, /VEYROST HEALTH<\/text>/);
    assert.match(badge, coverage?.complete ? /80\/100 B<\/text>/ : coverage ? /INCOMPLETE<\/text>/ : /UNKNOWN<\/text>/);
  }
});

test("printed badges maintain a low-ink outline and a readable status without background fills", () => {
  for (const [score, coverage, label] of [
    [80, {complete:true, issues:[]}, "80/100 B"],
    [80, {complete:false, issues:[]}, "INCOMPLETE"],
    [80, undefined, "UNKNOWN"],
    [null, {complete:true, issues:[]}, "UNAVAILABLE"]
  ]) {
    const badge = renderBadge(score, "B", coverage);
    assert.ok(badge.includes("@media print{.badge-base,.badge-heading{fill:none}.badge-divider,.badge-border{display:inline;stroke:#171717}text{fill:#171717}}"));
    assert.ok(badge.includes(">" + label + "</text>"));
    // Normal screen colors remain unchanged.
    assert.match(badge, /class="badge-base"[^>]*fill="#202b3d"/);
    assert.match(badge, /class="badge-heading"[^>]*fill="#344760"/);
  }
});
