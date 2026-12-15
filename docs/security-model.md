# Security model

## Meaning of a complete result

A schema 2 report describes the **declared scan scope**. `coverage.complete: true` means the selected filesystem traversal, supported text reads, and built-in checks finished without a recorded coverage issue. It does not certify that a project is secure, production ready, or free of secrets.

The nine repository-health checks preserve their existing scoring and rule API. Credential detection covers three heuristic families: supported private-key headers/blocks, selected GitHub token formats, and AWS access-key identifiers. It does not validate credentials with a provider, execute a repository, inspect Git history, audit dependencies, follow symlinks, decode arbitrary encodings, or cover every provider format. An AWS access-key identifier alone is not its paired secret key. Examples and fixtures can be false positives.

## Filesystem boundary

The scanner resolves the operator-selected root once and pins its canonical path and observed identity for subsequent traversal and reads. It checks every descendant component without following symlinks, opens regular files with `O_NOFOLLOW` and `O_NONBLOCK` where supported, and compares path/file identities before opening, after opening, and after reading. Directory and admitted-file stamps are checked again after the scan. Devices, sockets and FIFOs are excluded.

Directory enumeration uses `opendirSync` with a fixed buffer and closes iterators in `finally` blocks. Files use bounded reads and descriptors are closed in `finally` blocks. A read error, obvious replacement, size/time change, unsupported path, or failed directory check prevents a complete result. Raw filesystem error messages are not copied into reports.

These checks detect common races; they do not create an atomic snapshot. Node's portable path APIs cannot prevent every adversarial filesystem mutation, hard-link relationship, timestamp manipulation, mount change, or operating-system race. Scan a stable working tree when evidence must be reproducible. Do not grant the scanner privileges beyond the files it should inspect.

## Declared selection policy

The default excluded directory names are `.git`, `node_modules`, `coverage`, `dist`, and `build`. Additional configured directory names extend that set. These directories, ignored entries, symlinks, special files, and unsupported text extensions are deliberate exclusions, represented by counters. Counters describe encountered/pruned entries, not an enumeration of every descendant inside an excluded directory.

The root `.gitignore` and configured `ignorePatterns` use a limited ordered glob dialect: literal names, `*`, `?`, `**`, slash boundaries, and later `!` negation. Nested ignore files, Git index state, full escaping syntax, and every Git-specific matching rule are unsupported. A pruned directory cannot be reopened by a later child negation. For example, `assets/**/file.json` requires the intermediate slash in this dialect. The shared matcher uses finite states and an aggregate 10,000,000-step guard; it does not execute native backtracking regexes derived from ignore patterns.

The root `.gitignore` is reserved once as policy input, even if its own contents exclude its name. It still obeys canonical-root, byte, encoding, and file-admission budgets. Other special files, including README, LICENSE, package metadata and workflows, are read only after ordinary traversal admission.

Selected text includes README and LICENSE/LICENCE names, `.gitignore`, bare `.env`, `.env.*`, and the explicit extensions in [constants.js](../src/constants.js): common JavaScript/TypeScript, JSON, Markdown/text, YAML/TOML/INI, shell, web, common programming-language, SQL, Terraform, and configuration files. Ignore rules still apply to `.env` files. A selected file containing NUL bytes or invalid UTF-8 causes incomplete coverage; it is not silently treated as empty. Other non-text formats are outside scope. UTF-8 text with no NUL is a heuristic classification, not a proof that data is human-readable.

## Resource budgets

All configurable limits are validated safe integers. A reached boundary is allowed when the scan ends exactly there; attempting to exceed it records an issue. No result silently clips selected files, bytes, directories, entries, depth, findings, or issues.

| Setting | Default | Hard maximum |
|---|---:|---:|
| `maxFiles` | 5,000 | 100,000 |
| `maxFileBytes` | 1,048,576 | 16,777,216 |
| `maxTotalBytes` | 16,777,216 | 134,217,728 |
| `maxDirectories` | 5,000 | 50,000 |
| `maxEntries` | 50,000 | 500,000 |
| `maxDepth` | 32 | 128 |
| `maxFindings` | 1,000 | 10,000 |
| `maxIssues` | 200 | 2,000 |

Each configurable minimum is 1, except `maxDepth`, whose minimum is 0 (root files only). The root counts as one directory. Unsupported regular files still use a file-admission slot; excluded entries still use an enumeration slot.

Configuration input has a separate fixed 65,536-byte preflight bound. Explicit external configuration remains supported when the operator selects it, but it must be a bounded regular UTF-8 file and not a file symlink. If the same configuration is admitted as a repository text file, its captured bytes are reused with identity and scan-budget checks. Invalid JSON errors do not echo input. The root ignore file also has a 65,536-byte bound; at most 1,000 effective patterns of 1,024 characters each are supported. Portable report paths are relative, at most 4,096 characters, and exclude traversal, backslash, colon, C0/C1 controls and bidirectional-format controls.

The cache retains at most the admitted text-byte budget. JavaScript strings, metadata, decoding buffers, and findings require additional memory; these values are not an exact resident-memory guarantee. Credential matching stops allocating occurrences at the finding budget. Existing hygiene-rule intermediate arrays are separately bounded by the file limit (the workflow rule produces at most two findings per admitted workflow); the final flat and nested finding lists share the final finding cap. Limited reports retain the highest-severity findings first, with stable ties; their coverage remains incomplete.

## Incomplete evidence and identities

Every coverage issue sets `complete: false`. Issue records contain only a bounded code and relative path. Overflow replaces the last issue with `MAX_ISSUES`. Resource exhaustion, failed reads, strict encoding failures, changed paths, invalid package metadata, and invalid/over-budget ignore policy therefore cannot produce a clean gate. Exit **4** takes precedence over `failOn: "none"` and ordinary severity thresholds. Legacy reports without explicit coverage are not complete evidence.

A policy fingerprint binds the effective rule/scanner versions, matcher version, ignore ordering, directory exclusions, text-selection policy, and fixed policy guards. It intentionally excludes severity thresholds and configurable resource budgets. A complete scan can be compared with a complete scan using a different sufficient budget; incomplete scans remain unsuitable for a clean regression conclusion.

Finding identity binds rule, relative path and semantic identity. Credential identities hash the complete matched material locally; private-key headers hash a disjoint range to the next private-key boundary (including an END marker), or to EOF if no later boundary exists. A valid block therefore includes its body; nested or malformed headers cannot trigger repeated overlapping tail hashing. Whitespace changes inside a key block do not change identity. Token/AWS/header detection proceeds independently through the content, so an unterminated header cannot suppress subsequent credential occurrences. Line shifts and severity changes do not change identity; a replaced credential does. Repeated credentials retain repeated occurrences with equal fingerprints, allowing multiset comparison.

Hashes are deterministic evidence, not encryption, proof of origin or authenticity. An attacker who can replace an untrusted report can also recompute its digest. File paths and fingerprints can reveal project structure or permit confirmation of guessed values. Protect reports and snapshots accordingly.

## Implementation references

The implementation uses documented Node filesystem and decoding APIs; runtime behavior is verified by the repository's CI, rather than inferred from documentation alone. References checked on 2026-12-15:

- [Node filesystem APIs](https://nodejs.org/api/fs.html): directory iterators, bounded descriptor reads, `lstat`, `realpath`, and platform-dependent open flags.
- [Node TextDecoder](https://nodejs.org/api/util.html#class-utiltextdecoder): fatal UTF-8 decoding.
- [Node crypto hashes](https://nodejs.org/api/crypto.html#class-hash): local deterministic SHA-256 evidence.

The tool does not execute repository scripts, install its dependencies, or contact credential providers while scanning.
