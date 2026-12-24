# Comparing repository review and secret scanning tools

Workflow documentation checked **2026-12-24**; the separate specialist-tool
source snapshot and benchmark below are dated **2026-12-15**. These tools serve
different jobs. DEVKIT focuses on bounded repository health checks and conservative
offline before/after review. It does not replace a code-analysis platform or a
mature specialist scanner.

## Choose the review workflow that fits the decision

The workflow references below compare documented functionality, not detection
quality, speed, benchmarks, or total feature parity. Reviewdog and SonarQube were
**not executed** in this comparison.

| Workflow | Inputs and decision | Outputs and where it runs | When to choose it |
|---|---|---|---|
| [Reviewdog](https://github.com/reviewdog/reviewdog) | Consumes diagnostics from external tools; can filter them using a patch diff. | Local terminal reporting or configured code-hosting review/check reporters. | You already have linters and want their findings associated with a change or pull request. |
| [SonarQube Community Build quality gates](https://docs.sonarsource.com/sonarqube-community-build/quality-standards-administration/managing-quality-gates/introduction-to-quality-gates) | Evaluates conditions on analyzed project metrics, including conditions for new or overall code. | Project-level gate status, configurable policies and integration with a CI pipeline. | Your organization needs managed analysis and metric-based quality decisions, such as test coverage or duplication. |
| VEYROST-DEVKIT | Compares two separately captured, validated local snapshots of the declared repository-health policy. | Local terminal, structured JSON, Markdown or standalone HTML; exit status for scripts; optional compact presentation. No account or remote reporter is needed. | You need a self-contained before/after review, an explicit statement of inspection completeness, and evidence that can be retained locally. |

A patch filter, a release-quality metric gate and a portable evidence comparison
answer different questions. DEVKIT is **not** a Git-diff linter integration or
a replacement for test-coverage measurement, language-semantic analysis, PR
annotations, or organization-wide policy administration. It does not run project
tests or automatically post comments. Use existing linters, project tests and
appropriate quality tooling alongside its local review.

The useful lessons from these peers are clarity about **what a gate measures**
and a review presentation that lets people act without losing the decision.
DEVKIT's own gate concerns introduced/worsened occurrences in complete compatible
evidence, not arbitrary release metrics or changed source lines. A useful future
workflow improvement is a clearer human handoff between local evidence and review
approval, not a claim to have implemented the peers' integrations or analysis.

### Practical offline reviewer handoff

Capture before and after using the [review workflow](review.md), under the same
tool version and declared scan policy. Run project tests separately. Keep the
original snapshots outside the inspected project, using new output files.
An incomplete capture is not a usable clean baseline; review its coverage problems.

From the directory containing the two saved snapshots, check them without
reopening the project:

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
```

These single-file checks can establish the structure and recorded coverage of
each artifact, but not that the sources are authentic, belong to the same
project, or are compatible. The baseline goes first when comparing them.

For an installed checkout whose `compare --help` lists `summary-json`, save
only the aggregate machine-readable decision. Use a fresh output filename:

```sh
status=0
veyrost-review compare before.json after.json --fail-on medium \
  --format summary-json --output decision.json || status=$?
printf 'Review exit: %s\n' "$status" >&2
```

If using this as the last step of an automation, end with `exit "$status"` to
preserve the comparison result. Exit 0 means a complete compatible comparison
without introduced/worsened occurrences meeting this threshold; existing debt can
remain. Exit 1 means the threshold was met. Exit 4 means evidence is incomplete or
incompatible and remains a failure even with `--fail-on none`. Exit 2 can mean no
new output was written. An older checkout can use `--format summary` for the
compact human-readable outcome instead.

Review the saved decision before sharing it. The aggregate JSON omits individual
findings, paths and raw evidence, but health scores, counts and coverage may still
be sensitive. The terminal save confirmation separately discloses the local
destination path. Retain the original snapshots rather than treating a summary
as the entire evidence record. For an authorized detailed human review, render
a separate local report from the same snapshots and threshold:

```sh
veyrost-review compare before.json after.json --fail-on medium \
  --format html --locale tg --output detailed-review.html
```

The report is a standalone HTML presentation; its chosen interface language
does not translate raw findings or change the gate. It can contain filenames and
other detailed local evidence. Open and inspect the local file rather than
publishing it automatically. Neither output format requires a code-hosting token
or contacts a review service.

See [CLI reference](cli-reference.md), [privacy and terminal transcripts](privacy.md)
and [gate semantics](review.md) for exact options, sharing precautions, and limits.

## Specialist-tool comparison (dated benchmark)

## Projects and versions

| Project | Stars at source check | License | Version examined | Executed in this benchmark? |
| --- | ---: | --- | --- | --- |
| [Gitleaks](https://github.com/gitleaks/gitleaks) | 31,833 | MIT | 8.30.1 | Yes; 15 Gitleaks invocations within the 45-execution comparison. [Actual results](benchmark.md) |
| [detect-secrets](https://github.com/Yelp/detect-secrets) | 4,691 | Apache-2.0 | 1.5.0 | No; documentation comparison only |
| [Secretlint](https://github.com/secretlint/secretlint) | 1,516 | MIT | 14.1.0 | No; documentation comparison only |
| VEYROST-DEVKIT | Not a selection criterion | MIT | Old main 0.2.0 and current 0.3.0 source | Yes; 0.2.0 and 0.3.0 were packaged, locally installed and measured |

Star counts are a dated selection filter, not evidence of security, maintenance capacity, or detection quality. Peer code has not been copied into DEVKIT. Their licenses remain their own.

## Feature matrix

DEVKIT entries describe the implemented 0.3.0 source. [Actual acceptance](benchmark.md) at commit 4950fb323721f9db25b235e663ba61aa62c1812e passed installed-command scenarios on Node 18/26 and offline Chromium report checks. Peer features beyond the executed Gitleaks cases are documentation comparisons, not runtime claims.

| Dimension | DEVKIT 0.3.0 source | Gitleaks 8.30.1 | detect-secrets 1.5.0 | Secretlint 14.1.0 |
| --- | --- | --- | --- | --- |
| Primary job | Local repository health plus before/after evidence review | Broad secret detection in Git history, directories and stdin | Prevent new secrets through baselines, auditing and hooks | Pluggable credential linting for files, globs, stdin and CI |
| Detection scope | Three built-in patterns: private-key headers, GitHub token shapes, AWS access-key shapes; health rules | Extensive bundled configurable rules, keywords, entropy and allowlists | Detector plugins including service patterns, base64/hex entropy and configurable filters | Recommended and custom rules, including provider-specific detectors |
| Existing debt | Content-free snapshots; introduced, persisting, resolved, worsened and unobserved classifications | Baseline report suppresses existing findings | Baseline update/audit and staged/all-tracked-file hooks | Ignore files/comments and configurable rules; a DEVKIT-style repository-health evidence comparison is not described in the referenced README |
| Inspection boundaries | File, byte, directory, entry, depth and finding budgets; incomplete coverage fails independently of severity threshold | Maximum target size, archive/decode depth and timeout controls; large targets may be skipped | File/line/secret exclusions and detector/filter configuration | Cascaded ignore files, gitignore policy and glob selection; walker avoids following discovered symlinks |
| Portable output | No source excerpts, raw credentials or token prefixes; fingerprints and relative filenames remain sensitive | JSON, CSV, JUnit, SARIF and template reports; explicit redaction flag | Machine-readable baseline and interactive audit workflow | Multiple formatters, JSON and masking; secret values are masked by default |
| Runtime | Node.js; no runtime packages; no repository code execution | Native executable; local Git mode uses Git | Python package with plugin system | Node.js 22+ or standalone executable/container |
| Network caveat | Analysis has no credential-validation or upload feature | This benchmark uses the local directory CLI and no online service | Disable verification with --no-verify for offline use; documentation explicitly describes network verification | Custom rules/plugins must be assessed independently; none are executed in this comparison |
| Repository-health checks | README, license, ignore policy, package metadata, tests, CI, contribution/security docs and changelog | Not the evaluated purpose | Not the evaluated purpose | Not the evaluated purpose |

Absence of an equivalent completeness contract in the referenced peer documentation is not a claim that a peer has no internal limits or error handling. DEVKIT completeness applies only to the declared supported-file and rule policy, never to all possible secrets. Unsupported types and deliberately ignored paths remain outside that policy.

## What is useful about the review workflow

A complete capture records existing debt without failing the capture command, as verified through the installed executable. Comparison then gates introduced or worsened findings at a selected severity while keeping unchanged debt visible. Incomplete evidence and mismatched scan policies cannot produce a clean review; findings that are no longer observed under incomplete coverage are not called resolved.

Baselines, suppression, redaction and secret hashes already exist in other tools. DEVKIT does not claim to invent them. Its narrower contribution is combining repository-health checks with explicit bounded-scan evidence and a dependency-free local before/after workflow.

The snapshot digest detects accidental or deliberate changes to a particular serialized document, but anyone who can alter a snapshot can recompute its digest. It is neither a signature nor proof that a scan was honest. Relative filenames, finding identities and timing metadata can reveal project structure; treat evidence as project data.

## Fairness and maintenance limits

The benchmark uses identical generated files but different native rule sets. Faster execution cannot establish equivalent recall or precision. The known synthetic patterns are not a representative evaluation dataset, and the resource-limit probes intentionally expose different policies. No ranking or security certification follows from their timings.

The current Gitleaks main README, checked on the source date, says feature development has moved to Betterleaks and that future Gitleaks releases are intended for security patches. The executed Gitleaks release remains pinned at 8.30.1. This maintenance statement is not used to discount its established feature set.

Node 18 remains a tested compatibility floor for DEVKIT, but Node 18 and 20 have reached upstream end of life. Use a supported LTS runtime; the new acceptance workflow also tests Node 26. Compatibility testing is not a recommendation to deploy an unsupported runtime.

## Primary sources

All source reads below were performed on 2026-12-15. GitHub metadata provides the dated star/license snapshot; tag-specific README links describe the compared release behavior.

- [Gitleaks repository metadata](https://api.github.com/repos/gitleaks/gitleaks), [8.30.1 README](https://github.com/gitleaks/gitleaks/blob/v8.30.1/README.md), [default rules](https://github.com/gitleaks/gitleaks/blob/v8.30.1/config/gitleaks.toml), [release assets and digests](https://api.github.com/repos/gitleaks/gitleaks/releases/tags/v8.30.1), [current maintenance notice](https://github.com/gitleaks/gitleaks/blob/master/README.md).
- [detect-secrets metadata](https://api.github.com/repos/Yelp/detect-secrets), [1.5.0 README](https://github.com/Yelp/detect-secrets/blob/v1.5.0/README.md), [Apache license](https://github.com/Yelp/detect-secrets/blob/v1.5.0/LICENSE).
- [Secretlint metadata](https://api.github.com/repos/secretlint/secretlint), [14.1.0 README](https://github.com/secretlint/secretlint/blob/v14.1.0/README.md), [MIT license](https://github.com/secretlint/secretlint/blob/v14.1.0/LICENSE).
- [Node.js release schedule](https://github.com/nodejs/Release/blob/main/schedule.json).
- [checkout 7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1), pinned commit 3d3c42e5aac5ba805825da76410c181273ba90b1; [setup-node 7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0), pinned commit 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce.
