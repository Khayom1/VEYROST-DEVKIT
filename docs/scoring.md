# Scoring model

The public health score is a normalized maintenance signal from 0 to 100. Each check earns some or all of its raw points. The engine sums earned points, divides by total possible points and rounds the percentage. Nine checks provide 105 possible raw points.

| Check | Recorded check ID | Maximum raw points |
|---|---|---:|
| README quality | `readme` | 15 |
| License presence and recognition | `license` | 10 |
| Common ignore entries | `gitignore` | 5 |
| Package metadata and test command | `package` | 10 |
| Automated test files | `tests` | 15 |
| GitHub Actions workflow | `ci` | 15 |
| Contribution and security documentation | `project-docs` | 10 |
| Changelog presence | `changelog` | 5 |
| No detected secret patterns | `secrets` | 20 |
| **Total** | | **105** |

Some checks award partial credit and still report actionable findings. A changelog contributes five raw points; it does not raise the public score above 100. For example, 100/105 raw points rounds to 95/100.

### Read a check result without confusing it with the score

For a recorded check, `checks[].id` is the stable identifier,
`checks[].passed` is the recorded Boolean result, and
`checks[].points` / `checks[].possible` are the raw points.
Use the identifier to match the same check across local JSON reports
and detailed comparisons; human-facing labels may differ by format or
language.

For example, a synthetic README with sufficient text, Installation and
Usage headings but no License heading produces the `readme` check with
`passed: false`, 12 of 15 raw points and one low-severity finding.
The check still contributes its 12 points to the overall score, but does
not increase `summary.checksPassed`. That count divided by
`summary.checksTotal` is not the normalized health score.

The check's finding remains reviewable. A complete scan may return 0
under the default high-severity gate while this low finding remains;
`--strict` fails with exit 1. Check results, finding counts, and gate
exit codes answer different questions. Incomplete coverage takes
precedence over these interpretations. Use original JSON for exact
evidence; do not infer a pass or score from a display label alone.


### Interpret unavailable individual check evidence

When rendering a retained report directly, a newer terminal, Markdown
or HTML renderer labels a missing or non-Boolean check result as
`not available` (localized in HTML). A string such as `"false"` is
not a recorded Boolean. The existing explicit Boolean false remains
**REVIEW**, even if its point pair cannot be interpreted.

A usable raw point pair contains integers: possible points from 1
through 1000, and earned points from 0 through possible. A valid
pair such as 0/15 is recorded evidence, not an unavailable value.
If the points are malformed or inconsistent, the pair is displayed as
`not available`. A claimed pass with only 3/5 points is not a verified
passing check; the valid 3/5 pair remains visible while the result is
unavailable. Do not infer a check passed solely because the displayed
points are equal.

Earlier human renderers may incorrectly label a truthy non-Boolean
value as PASS or display malformed points. Review the original JSON
and capture fresh evidence when needed. The newer rendering is not
snapshot validation, a recomputed score, or a changed gate decision;
the original structured evidence and scoring rules remain unchanged.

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

In revisions with explicit standalone SVG score captions, `OUT OF 100`
accompanies a visible verified numeric score, including zero. A withheld
but recorded provisional score displays `?` with `NOT VERIFIED`; an
absent or invalid score displays `?` with `NOT AVAILABLE`. The
provisional number remains in the SVG's accessible description; hiding
it from the visible card is not redaction. Older scorecards may use
`OUT OF 100` beside a question mark, so inspect the original JSON before
interpreting or sharing an older card. These captions do not declare a
passing comparison gate.

This distinction applies to presentation, not a rewrite of captured
evidence or a change to the scanner's scoring rules. Do not calculate a
new score from missing fields or use a visual badge as a gate result.

The original scanner's --strict mode fails on a score below 80 or low-or-higher findings, while incomplete inspection returns 4 first. A before/after review shows check and score changes but gates introduced/worsened finding severity. An unchanged high finding remains debt rather than becoming a new regression.

A score is not a security rating, compliance statement, proof that tests ran or guarantee that a repository is safe. Detector coverage is intentionally limited. Read findings and coverage together.
