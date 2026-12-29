# Scoring model

The public health score is a normalized maintenance signal from 0 to 100. Each check earns some or all of its raw points. The engine sums earned points, divides by total possible points and rounds the percentage. Nine checks provide 105 possible raw points.

| Check | Maximum raw points |
|---|---:|
| README quality | 15 |
| License presence and recognition | 10 |
| Common ignore entries | 5 |
| Package metadata and test command | 10 |
| Automated test files | 15 |
| GitHub Actions workflow | 15 |
| Contribution and security documentation | 10 |
| Changelog presence | 5 |
| No detected secret patterns | 20 |
| **Total** | **105** |

Some checks award partial credit and still report actionable findings. A changelog contributes five raw points; it does not raise the public score above 100. For example, 100/105 raw points rounds to 95/100.

## Grade bands

| Normalized score | Grade | Interpretation |
|---|---|---|
| 90–100 | A | Strong checked maintenance baseline |
| 80–89 | B | Good baseline with remaining improvements |
| 70–79 | C | Several practices need attention |
| 60–69 | D | Multiple foundational gaps |
| 0–59 | F | Critical checked maintenance gaps |

The legacy scoreRepository helper also returns a normalized 0–100 score and the same grade bands. It exposes earnedPoints and possiblePoints for callers that need its raw Boolean-check assessment. The rule-based engine additionally supports partial check credit, so the legacy helper and engine are different assessments even though both use the same public percentage scale.

## Coverage matters more than presentation

A score describes observed evidence. Incomplete inspection does not establish that an unobserved secret or missing document is absent. Reports mark scores provisional; SVG cards and badges show INCOMPLETE rather than a green letter grade. A legacy report without coverage is unknown, not complete.

### Recorded zero is different from an unavailable score

The scanner's current JSON report records `summary.score` as a number.
A recorded zero is a real observed value, not a missing measurement.
For visual interpretation, the recorded value must be a finite number
in the inclusive range 0–100. A numeric-looking string such as `"88"`,
`null`, or an out-of-range value such as `140` is unavailable, not a
score to round, coerce or clamp to the nearest endpoint. The internal
`explainScore` helper normalizes inputs for its grade-band calculation;
that behavior is not a way to repair unavailable report evidence.

| Evidence | How to interpret a visual score |
| --- | --- |
| Complete coverage, numeric score | The recorded score and grade describe the checked maintenance scope. |
| Incomplete or unknown coverage, numeric score | The score is provisional; do not use its grade as a verified result. |
| Score absent, null or invalid | There is no recorded score to interpret, even if coverage metadata says complete. |

Newer standalone SVG and compact badge renderers withhold an unavailable
score and grade rather than substituting zero. In newer builds that also
include full-report score validation, terminal, Markdown and HTML display
an unavailable score and grade without a numeric scale. The HTML labels
follow the selected report language. A standalone card shows
a question mark and a readable unavailable label; a complete-coverage
badge with an unavailable score shows `UNAVAILABLE`. Incomplete and
unknown coverage keep their own labels. Older images can display a
number for malformed evidence; consult the original JSON. In newer
builds, the compact badge also rejects finite values outside 0–100 instead
of clamping them to 0 or 100. A valid recorded score of 100 remains 100.
If a badge and a detailed report disagree, check the original recorded
score, coverage and tool version before drawing a conclusion.

This distinction applies to presentation, not a rewrite of captured
evidence or a change to the scanner's scoring rules. Do not calculate a
new score from missing fields or use a visual badge as a gate result.

The original scanner's --strict mode fails on a score below 80 or low-or-higher findings, while incomplete inspection returns 4 first. A before/after review shows check and score changes but gates introduced/worsened finding severity. An unchanged high finding remains debt rather than becoming a new regression.

A score is not a security rating, compliance statement, proof that tests ran or guarantee that a repository is safe. Detector coverage is intentionally limited. Read findings and coverage together.
