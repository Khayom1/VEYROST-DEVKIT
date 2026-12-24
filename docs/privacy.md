# Privacy

VEYROST-DEVKIT scans locally without an account, API key, analytics service, runtime dependency, or network connection. Repository text and configuration are processed by the local Node.js process. The scanner does not execute repository scripts or intentionally collect or transmit personal information.

## Data processed and retained

Only admitted, supported text files enter a bounded per-scan cache. The same captured bytes serve metadata, hygiene and credential checks; files are not concatenated into one repository-sized string. A separately bounded configuration preflight is reused when that file is admitted to the scan. The cache is not written to disk by the analysis engine.

Reports contain finding categories, explanations, severity, relative locations, coverage counters/issues, policy identity and finding fingerprints. The ordinary report retains the existing absolute repository field for local use. Portable snapshots omit the absolute repository field and source contents. Neither format includes credential values, credential prefixes, matching excerpts, or private-key bodies. Findings use fixed built-in messages rather than raw metadata strings.

Filenames, paths, timestamps, project-health information, and deterministic digests can still be sensitive. A digest does not encrypt a secret or establish who produced evidence. Someone with a candidate value and the relevant rule/path can potentially confirm a guess. Do not publish private repository reports or snapshots merely because source text is omitted.

## Boundaries and operator choices

The selected scope excludes default/configured ignored directories, root-ignore matches, symlinks, special files, and unsupported text types. Bare and suffixed environment files are selected unless policy excludes them. Coverage therefore describes a declared local policy, not every file or every possible credential.

A binary, unreadable, changed or malformed selected text input, an invalid policy, or an exhausted resource budget is recorded as incomplete. Error records contain codes and relative paths, without operating-system error messages or file contents. Configuration parse failures do not echo input.

The operator controls output destinations and sharing. The CLI requires snapshots and scanner report files to be outside the scanned tree. Check output permissions before sharing evidence. Third-party CI, artifact storage, package registries, Git hosting, and commands the operator runs are separate services with their own policies; the scanner itself does not upload evidence to them.

### Saved artifacts and terminal transcripts

A portable snapshot or comparison can omit the absolute project directory
from its contents while the terminal confirmation still includes an absolute
local output path. The scanner's report-save and snapshot commands, default
or English compare/inspect, and detailed and machine-readable formats retain
these save confirmations, even if you supplied a relative filename.
Explicit non-English compact inspection text or Markdown, `summary` and `summary-md`
saves instead acknowledge the requested file write and actual exit code
without echoing the destination. The saved artifact is unchanged. This is
not a redacted terminal transcript: the original command and other messages
may still reveal paths or private data. When saving compact inspect text or Markdown,
`summary` or `summary-md` with `--output`, an explicit `--quiet-save`
can omit the acknowledgment entirely in any locale. It does not hide error
diagnostics or modify the file, and it cannot make a failing gate pass.
The command itself may still reveal the chosen path; review the file and
terminal transcript separately.

When sharing evidence, review the intended file rather than copying the
whole terminal transcript or screenshot. Check the transcript separately for
local directory names, account names, and other unintended context. A
path-free compact inspection text, Markdown or JSON still contains capture metadata, score,
and aggregate counts, so assess those before sharing too.

See [security-model.md](security-model.md) for precise scope, limits, fingerprints and race limitations, and the review-workflow documentation for snapshot validation and comparison.
