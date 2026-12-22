# Architecture

VEYROST-DEVKIT is a dependency-free local Node.js application. Its analysis engine exposes schema 2 coverage-aware reports while preserving the existing rule/check and scoring shape.

## Analysis pipeline

1. The CLI validates options and chooses a root. Configuration is loaded through a fixed-size, strict UTF-8 regular-file reader; invalid input produces a sanitized usage error.
2. The scanner pins the canonical root, reserves the root ignore policy, and walks directories through bounded iterators. It applies the shared finite-state ignore matcher and explicit file/directory/entry/depth limits.
3. Admitted supported files enter one bounded text cache. Each file's identity is checked before and after its read. Configuration bytes from preflight are reused when applicable. The cache serves all later rules without filesystem rereads.
4. Per-file credential matching uses one forward line cursor. It hashes matched material locally, retains duplicate occurrences, and stops at the shared finding budget. It never joins all repository files or repeatedly slices the complete prefix to count lines.
5. The nine existing rule functions consume the scan object, including `readText`, parsed package metadata, feature flags and `hasChangelog`. Existing scores and check IDs are retained.
6. The engine deduplicates ordinary identical findings while retaining material occurrences, enforces the final finding cap across flat and nested lists with highest-severity retention when limited, and attaches coverage plus stable fingerprints.
7. Renderers display the report's completeness. Exit policy returns 4 for incomplete or legacy/unknown coverage before applying ordinary severity or strict-score gates. Snapshot/comparison layers validate portable evidence and preserve finding multiplicity.

## Core module responsibilities

| Module | Responsibility |
|---|---|
| `constants.js` | Version, default/hard budgets and explicit text-selection policy |
| `config.js` | Bounded configuration loading, shape/value checks and private preflight cache |
| `fs-safe.js` | Canonical containment, regular-file admission, bounded reads, identity comparisons, strict decoding and descriptor cleanup |
| `ignore.js` | Ordered limited-glob parsing and bounded finite-state matching |
| `coverage.js` | Canonical policy hashing, fixed coverage shape and bounded issue admission |
| `scanner.js` | Incremental traversal, scope/exclusion accounting and one per-file text cache |
| `rules/secrets.js` | Per-file credential occurrences, linear line accounting and material identity |
| `findings.js` | Stable identities, occurrence-aware deduplication and severity counts |
| `engine.js` | Existing rule/score integration and bounded schema 2 report construction |
| `exit-codes.js` | Stable 0/1/2/3 meanings plus fail-closed incomplete exit 4 |

## Coverage contract

`coverage` contains exactly `complete`, `limits`, `counts`, `issues`, and `policyFingerprint`. The fingerprint is 64 lowercase hexadecimal characters. Complete means no coverage issues in the declared scope; it is not a security certification.

`limits` contains the eight configurable limits documented in [security-model.md](security-model.md), plus fixed `maxConfigBytes`. `counts` contains:

- `entriesVisited`: processed directory entries, including excluded entries.
- `directoriesVisited`: successfully opened directory iterators, including the root.
- `filesDiscovered`: admitted regular files, including unsupported text types.
- `filesRead`: completed bounded byte reads admitted to the scan cache, including completed reads rejected as binary/invalid UTF-8.
- `bytesRead`: bytes actually consumed for those reads and partial failed reads, including reused preflight bytes when admitted. An admitted repository config counts once, against the same per-file and total read limits. An explicitly selected config outside the scanned repository has its own fixed preflight limit and does not consume repository scan budgets.
- `excludedEntries`, `symlinksSkipped`, `unsupportedFiles`: deliberate scope exclusions; pruned descendants are not enumerated. An explicitly excluded file counts as a visited entry but is not admitted. A regular file with an unsupported format counts toward file admission but not toward completed reads or bytes read. Neither case alone makes the declared coverage incomplete.
- `binaryFiles`, `failedReads`: selected inputs that could not provide usable text; binary/invalid encoding reads are included in failed reads.
- `findings`: retained flat findings, equal to the report's finding count.

Every issue is `{code,path}`, where the path is portable and relative, or `.` for a global/root issue. Codes distinguish resource limits, read/directory/root errors, changed files, encoding/binary failures, unsupported paths and invalid metadata/policy. Issue records never copy raw filesystem errors. When distinct issues exceed `maxIssues`, a `MAX_ISSUES` marker at `.` replaces the last issue slot without exceeding the cap. Snapshots and comparisons keep the marker and still report incomplete coverage.

Counters never exceed their corresponding configured admission/read budgets. A fixed ten-million-step ignore guard and bounded policy/path sizes supplement configurable resource limits. Findings and issues have final hard caps; ordinary hygiene temporary arrays also remain bounded by file admission. Incomplete traversal selection may depend on filesystem enumeration order and must not be used as a complete comparison baseline.

Reaching an entry or regular-file limit exactly is complete if traversal finishes there. If another entry exceeds `maxEntries`, the scan records `MAX_ENTRIES` at the containing directory without counting the extra entry. If traversal has room for the entry but admission would exceed `maxFiles`, the extra entry is counted as visited, not admitted, and `MAX_FILES` names that relative file. Both cases save incomplete snapshot evidence and prevent a clean comparison.

`maxDirectories` includes the repository root and empty directories. Reaching it exactly is complete if no additional directory needs to be opened. The first additional directory is counted as a visited entry, not an opened directory; `MAX_DIRECTORIES` names its relative path and the saved coverage is incomplete.

`maxDepth` counts the repository root as depth zero. A directory one level beyond the cap is counted as a visited entry but is not opened. `MAX_DEPTH` names that branch, traversal still visits in-scope siblings, and the saved evidence is incomplete. Descendants of the pruned branch do not consume file or entry budgets.

`maxFileBytes` and `maxTotalBytes` count on-disk bytes, not decoded characters. Reaching a byte limit exactly does not make the scan incomplete (an empty file also needs no remaining byte budget). If a selected file exceeds either bound, the scan records the applicable issue. `snapshot` still saves the evidence and exits 4; comparing it also exits 4, even with `--fail-on none`.

## Evidence and testing

Report schema changes require matching strict snapshot validation. Finding identity excludes line number and severity so moved findings and severity changes remain comparable, while matched credential material changes identity. The comparison layer must treat repeated fingerprints as a multiset.

Core tests use real temporary files and directories for limits, cache reuse, decoding, symlinks, malformed inputs, root/file replacement and descriptor cleanup. Deterministic fault injection exercises narrow race/error windows; it is not proof that every operating-system race is prevented. Public CI runs the actual Node test suite. Package/CLI acceptance and benchmark workflows are maintained separately and test installed command behavior without publishing packages.

A scan is synchronous and bounded, but not an atomic filesystem snapshot. Changing-tree and platform limitations are documented in [security-model.md](security-model.md). No module in this pipeline deploys services, installs repository dependencies, sends network requests, or publishes scan data.
