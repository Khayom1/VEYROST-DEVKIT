# Choose the right review artifact

Use this page after installing VEYROST-DEVKIT and obtaining one or two existing
local snapshots. It is a decision guide, not another capture tutorial.
For copyable commands with a translated explanation, see the
[15-language quick start](review-languages.md).
[Choose an installed output language](language-choice.md) before selecting a localized artifact.
For the exact installed options, use `veyrost-review inspect --help` and
`veyrost-review compare --help`. If optional compact Markdown for one snapshot (`inspect --format markdown`)
or two snapshots (`compare --format summary-md`) or a preferred
human-readable locale is not listed by **that command's** actual help,
use its existing compact text or canonical JSON instead. See [explicit one-snapshot output choices](#explicit-one-snapshot-output-choices) for help that lists several format values. Translated documentation is not a claim
that every installed version has all 15 display locales.

## What question are you answering?

| Question | Artifact to choose | What stays in the artifact |
|---|---|---|
| Is this one saved snapshot structurally valid, and what coverage does it record? | `inspect`, `inspect --json` for a script, or optional compact `inspect --format markdown` for a reader if installed help lists it | Capture time, tool/version, coverage and counts, score/grade; no individual findings or file paths. This is not a comparison. |
| Does this change pass the selected review threshold? | `compare --format summary` for a reader, optional `compare --format summary-md` if listed, `compare --format summary-json` for a machine | Aggregate decision, score, counts, before/after coverage and reason codes. No individual evidence or paths. |
| Which recorded details explain the result? | `compare --format html` for a detailed local review, or full `text`, `markdown` or `json` | Individual evidence, which can include relative filenames and identifiers. HTML interface languages depend on the installed revision. Keep detailed files private unless sharing is necessary. |
| Can a teammate repeat the comparison later? | The original two snapshot files, kept in protected storage | Portable evidence, including relative locations and deterministic fingerprints. Required source artifacts for repeat comparisons; summaries cannot replace them. |
| Is the project ready to release or safe to use? | Separate actual build, test and review results | No VEYROST-DEVKIT format certifies universal project quality, security, or runtime behavior. |

A comparison is not a scan, and an inspection of a snapshot is not a
comparison. These commands use already-captured evidence. The original
project is not required to inspect or compare a saved snapshot.

For a small handoff, start with aggregate output and share only if the
recipient needs it. A path-free summary is not automatically public:
capture metadata, score, counts, coverage and the selected threshold may
still reveal private project information. A save confirmation also shows
a local destination path separately from the report itself.
See [privacy](privacy.md#saved-artifacts-and-terminal-transcripts).

## Choose between a scanner and a saved review

The scanner reads a selected project now. A saved review reads only
previously captured evidence. Choose the command before choosing its output
format:

| Need | Command | Important limitation |
|---|---|---|
| Full report or image scorecard of one current project | `veyrost-devkit ./project --format svg` (or text, JSON, Markdown, HTML, badge) | Not a before/after gate. |
| Compact before/after decision | `veyrost-review compare before.json after.json --format summary-json` | No individual findings or file paths in the compact artifact. |
| Inspect one saved snapshot | `veyrost-review inspect before.json --json` | No scanner run or comparison decision. |

The scanner's SVG and badge formats do not belong to `compare`; compact
comparison summaries do not belong to the scanner. Check installed help
before copying a command.

Recent source revisions record capture time and the producing tool version
in full scanner text, JSON, Markdown, HTML and standalone SVG scorecards.
The small SVG badge is only an aggregate indicator; it does not carry the
same provenance. Use the original structured report or snapshot for a
repeatable handoff. A timestamp and version describe the observation, not
its authenticity or current project state. Do not substitute the current
time or installed tool version when an older artifact lacks that metadata.

Recent terminal, Markdown and HTML renderers show `not available` for a
missing, blank or non-string recorded version (translated in localized
HTML). Earlier compact SVG scorecards with provenance required a short
version token for legibility. Newer renderers retain longer snapshot-valid
version tokens on two footer lines: the capture time and the complete
recorded tool version, also present in the accessible description. Invalid
or unsupported tokens remain `not available`; older scorecards may omit
provenance entirely. A normal version string is retained, not replaced
with the version of the reader. If the version is unavailable, use the original
artifact and capture a new observation when you need verified provenance;
do not edit the old report to fill in the missing value.

### Recover coverage before acting on recommendations

On a newer terminal renderer, an incomplete scan shows
`Resolve coverage issues and scan again before using a gate.`
When recorded coverage metadata is absent, the separate guidance is
`Capture fresh evidence with recorded coverage before using a gate.`
This recovery text appears before the recommendation preview, even when
no findings were observed. A missing finding or recommendation is not
proof that the declared scope was completely inspected.

Newer Markdown scanner reports apply the same distinction in **Next steps**,
before any available finding recommendations. Unknown coverage requires a
fresh capture; it does not establish that specific reads failed. Older
Markdown reports can show generic recovery or omit it when recommendations
are present. Use the recorded coverage status, not the presence of a
particular sentence, to decide whether evidence can support a gate.

If a retained coverage object has a missing or malformed issue list,
newer terminal and Markdown renderers show `Coverage issue list unavailable or
incomplete; only readable recorded issues are shown.` They keep readable
entries without treating the list as empty. Capture fresh evidence with
recorded coverage before using a gate; it is not enough to resolve only
the visible entries. A retained `MAX_ISSUES` record also warns that the
number of omitted issues is not recorded. A raw `complete: true` flag without a valid empty
issue list is not proof of complete coverage. Earlier renderers may
fail to display malformed evidence. Use the original local artifact or
a fresh capture; never replace an unavailable list with `[]` to make
a report appear complete. No renderer changes the stored evidence.

Newer HTML scanner reports show the same unavailable-list notice and
fresh-capture action in **Coverage**, in the selected supported HTML
interface language. They preserve readable recorded issue codes and paths
as original evidence, including the retention-limit notice when a valid
`MAX_ISSUES` record is present. Older HTML renderers may fail to display
malformed issue data; do not use that failure to infer an empty list or
complete coverage. The underlying JSON remains unchanged. A translated
message is interface guidance, not new evidence and not a browser test.

Older renderers may show only the original coverage label or issue
details without this explicit next step. Inspect the full local JSON
coverage object, resolve the recorded limits or failed reads, and capture
fresh evidence. Do not manually replace missing coverage or change the
gate based on the human text. The recovery guidance does not modify the
JSON or existing exit status (an actual incomplete scan exits 4).

### Understand recorded coverage counts

Recent terminal and Markdown scan reports distinguish files read from
enumerated files and bytes read, using `not available` for missing or
invalid counts rather than a guessed zero. The canonical numeric fields
remain `coverage.counts.filesRead`, `coverage.counts.filesDiscovered`
and `coverage.counts.bytesRead` in the original JSON.

Newer standalone SVG scorecards also show the recorded read/enumerated
counts in the footer, for example `1/2 FILES READ`, and include both
values in the accessible description. A missing read count is not
a zero count. Earlier scorecards may show just the number of files
enumerated; the smaller badge does not carry the full coverage counts.
The full JSON remains the source for the counts and issue details.

If a saved report records more files read than files enumerated (for
example, seven reads and two enumerated files), the counts are
inconsistent. Updated human report renderers show the read count as
`not available` instead of displaying an impossible ratio. They preserve
the recorded enumeration and byte count where available. Older renderers
may still display the inconsistent pair verbatim or omit one count.
A displayed unavailable count is neither zero nor a repair of the
original JSON. Retain the original evidence, investigate its capture
source, and capture fresh evidence before relying on these counts in a
gate. Do not edit the original counters to make the report look valid.

The same consistency principle applies to summary checks. A saved
`summary.checksPassed` of seven with `summary.checksTotal` of two
cannot be a valid passed-check count. Updated HTML, Markdown and
standalone SVG summaries display the passed count as `not available`
while retaining the recorded total. The SVG description agrees with its
visible label. Older reports may show the impossible ratio or omit the
summary. The renderer does not recalculate individual check decisions,
scores, or the original JSON; investigate the evidence source and
recapture before making a gate decision.

Severity totals provide a separate consistency check. If recorded
nonnegative severity counts sum to more than `summary.findings`,
updated terminal reports show the high/critical subtotal as
`not available`; HTML and Markdown severity summaries also remain
neutral instead of stating an impossible breakdown. Recorded individual
findings and the original JSON are preserved. Missing buckets are not
inferred to be zero, and the renderer does not recompute the score or
gate. Older renderers may still display the inconsistent counts or omit
the breakdown. Review the original evidence and recapture rather than
editing counters to reconcile them.

The detailed findings list is a separate record from the summary.
If `findings` is missing or not an array, or is empty while
`summary.findings` records a positive count, do not conclude that
the project has no findings. Updated terminal and Markdown renderers
show `Findings list: not available`; English HTML shows
`Findings: not available` (localized when supported). Older renderers
may show an empty state or fail to render missing detail. The recorded
summary and original JSON are preserved; the renderer does not recover
missing rows or recalculate the score or gate. A genuinely recorded empty
array with a zero or unavailable summary count still describes the
recorded list, not independent proof of complete coverage.
Retain the original artifact and capture fresh evidence using the same
intended project and policy before making a gate decision.

In revisions with individual finding-slot handling, a null, primitive,
array, missing entry, or record without a readable severity is shown
as an unavailable list entry. The readable neighboring findings
remain in their original order; terminal and Markdown recommendations
retain their original finding numbers. An unavailable entry is not
a clean finding or a new severity classification. It cannot supply
a recommendation, and the original summary and JSON remain unchanged.
Older renderers may fail, omit a slot, or show a default severity.
When details are missing, recapture with the same intended project
and policy before relying on a gate; do not reconstruct the missing
details from neighboring entries or the score.

Similarly, the detailed `checks` list is not the aggregate
`summary.checksPassed` or `summary.checksTotal`. A missing or non-array
check list, or an empty list with a positive recorded total, does not
provide verified per-check detail. Updated terminal and Markdown
renderers show `Checks list: not available`; English HTML shows
`Checks: not available` after the check table (localized when supported).
Older renderers may leave an empty check table or fail to render.
The recorded summary remains unchanged, and an unavailable list does
not convert past checks into passes or failures. Do not reconstruct
missing rows from a score or edit original JSON. A recorded zero and
a genuinely empty list remain distinguishable. Keep the original
artifact and recapture using the same intended project and policy
before making a gate decision.

In versions with individual check-slot handling, a null, primitive,
array or missing entry inside a check list is shown as an unavailable
row (English: `not available` for its label, result and points). The
readable neighboring checks remain in their recorded order; an
unavailable row is neither a passed nor a failed check. It does not
replace or correct the aggregate counts or original JSON. Earlier
renderers may fail on such an entry or omit a missing slot. Retain
the original artifact and recapture trustworthy evidence instead of
reconstructing the missing details from the score.

Newer terminal and Markdown scan reports add the recovery instruction
`Recorded check details are unavailable; recapture before relying on the checks.`
when the list or an individual check identity is unavailable. In newer HTML
scan reports the **Checks** section includes the same instruction in the
selected interface language. The guidance does not invalidate a genuinely
recorded zero-check list, change the recorded summary, or reconstruct missing
check results. Markdown no longer advises keeping checks passing solely
because there is no finding recommendation when check details are unavailable.
Any actual recorded finding recommendations remain visible. Older renderers
may show unavailable rows without recovery guidance, or even omit missing
detail; an apparently clean summary cannot substitute for readable checks.
Retain the original local JSON and capture fresh evidence for the same intended
project and policy before relying on the checks. This guidance is not a
new scan, a comparison decision, or an independent browser test.

These numbers are observations, not a success ratio. A complete declared
scan may read one of two enumerated files when the other is an unsupported
asset excluded from text inspection by policy. Conversely, a file may
have been read but fail strict UTF-8 decoding; equal read and enumerated
counts can still describe incomplete coverage. Inspect the explicit
`coverage.complete`, `coverage.issues`, `unsupportedFiles` and
`failedReads` fields before drawing conclusions. The words "No coverage
issues were recorded" report the issue list; they do not independently
certify completeness. Older human output may omit the denominator or
display unknown fields differently. Use the original JSON, not a ratio
derived from human-formatted numbers, in an automated gate.

The issue list is bounded by `maxIssues`. When more distinct issues are
encountered than can be retained, the final slot becomes the
`MAX_ISSUES` marker at `.`. For example, three failed text reads with
a two-issue limit can leave one detailed issue and that marker. Do not
treat the two entries as the total number of failures or assume the
marker is a file path. The capture is incomplete (exit 4), even with
`failOn: "none"`. Inspect the recorded counters and resolve the causes
before capturing fresh evidence, not merely raising the issue-list cap.

A scan scorecard with `INCOMPLETE` reports a known coverage problem;
`UNKNOWN` on newer revisions means verifiable coverage metadata is absent.
Both withhold the verified letter grade. In standalone SVG and badges the
provisional observed score remains in the accessible description rather than
as a visually final grade. In HTML the provisional score remains visible
with a qualification. Revisions with the stricter Markdown and terminal
scanner renderers retain the observed number and show the words
`grade not verified` instead of a letter grade. The recorded structured
data is not modified. If an older renderer still displays a letter
beside a provisional score,
do not treat it as a verified grade. Neither status permits a clean gate,
and a badge is not a substitute for the full evidence. Older images may combine incomplete
and unknown under one label; inspect the original report when in doubt.

## Read the decision before the numbers

For a local POSIX or PowerShell terminal handoff, see the
[exit-status guide](exit-status-handoff.md) before comparing saved artifacts.
It keeps the result with the report rather than treating a save notice as a pass.

1. **Read the exit code and recorded status.** `inspect` exit 0 means a valid
   snapshot with complete declared coverage, not a passing review.
   For `compare`, exit 0 means complete comparable evidence without a
   regression meeting the selected threshold; 1 means the threshold was
   met by a regression; 4 means incomplete or incompatible evidence. Exit
   2 is a usage, input or output error; exit 3 is an internal error.
   A saved file may exist even when compare exits 1 or 4.
2. **Check coverage and comparability.** `coverage.complete` is authoritative
   for the recorded scope: equal counts of read and discovered files are
   not sufficient to conclude completeness. For aggregate comparison JSON,
   check `comparable`, `reasons` and both coverage objects. Incomplete
   evidence cannot pass even if the threshold was disabled.
3. **Then compare totals and scores.** Equal scores are not a proof that
   all findings are gone. Existing issues may persist, and a low count
   of threshold-matching regressions is not a universal quality rating.
   The `score.provisional` flag and incomplete/unobserved markers matter.

   A numerical difference between observed scores is not a verified
   improvement or regression when `score.provisional` is true. Recent
   full text, compact text (`summary`) and full Markdown comparison
   renderers retain both observed scores and explicitly state
   "This is not a verified score change." without displaying a signed
   delta for that case. HTML gives the same qualification. Older text
   renderers may show the arithmetic difference beside a provisional
   marker; do not interpret it as verified progress. Machine JSON keeps
   the existing numeric `score.delta` and `score.provisional` fields.
   In automation, check `comparable` and `score.provisional` before
   interpreting a delta, rather than extracting a number from human
   report text. The comparison gate and exit status are unchanged.

### A small, verified example

These are excerpts from ordinary synthetic documentation-only fixtures, not
measurements of your repository. Two unchanged, complete snapshots yielded
this subset of the aggregate comparison JSON:

```json
{
  "status": "pass",
  "exitCode": 0,
  "comparable": true,
  "gate": {"threshold": "high", "failedFindings": 0},
  "score": {"before": 32, "after": 32, "delta": 0, "provisional": false}
}
```

This passes the selected regression threshold, not a requirement for a
particular score. Existing debt can remain. A separately captured fixture
whose file limit made the candidate incomplete yielded these fields:

```json
{
  "status": "incomplete",
  "exitCode": 4,
  "comparable": false,
  "failOn": "none",
  "reasons": ["AFTER_INCOMPLETE"],
  "gate": {"threshold": "none", "failedFindings": 0},
  "score": {"before": 32, "after": 28, "delta": -4, "provisional": true},
  "coverage": {
    "after": {"complete": false, "filesRead": 1, "filesDiscovered": 1, "bytesRead": 14}
  }
}
```

Even though `filesRead` equals `filesDiscovered` and `failedFindings`
is zero, the second result is incomplete. The zero count is not a pass
and `none` does not waive coverage requirements. Keep the original
captures, read detailed local coverage issues when needed, and do not
use the provisional score as a final quality assessment. These excerpts
are not complete JSON artifacts and cannot be used as snapshots.

One command per decision, from your existing artifact directory:

```sh
veyrost-review inspect before.json --json
veyrost-review compare before.json after.json --format summary
veyrost-review compare before.json after.json --format summary-json
veyrost-review compare before.json after.json --format html --locale tg --output review-tg.html
```

Use the same intended captures, order and threshold for both formats.
Run commands separately to retain the exit status (a nonzero gate might
stop an error-sensitive shell). Review the output before copying or
sending it; use a fresh output filename. A localized HTML report remains
detailed. Changing interface language does not translate individual
findings or change counts, evidence, threshold or exit status.

### Explicit one-snapshot output choices

Inspect reads one existing snapshot and always returns a compact
summary rather than the original portable evidence. If your installed
`veyrost-review inspect --help` advertises all three values for
`--format` (text, json and markdown), use an explicit value when you
need to select a presentation consistently. Older help may list only
the Markdown format; some earlier versions support neither optional
format nor human CLI locales. The original default text and `--json`
shortcut remain the portable fallback.

Choose one command per requested output:

```sh
veyrost-review inspect before.json --format text
veyrost-review inspect before.json --format json
```

On a revision advertising both values, `--format text` produces the same
bytes and result as `inspect before.json`; `--format json` is identical
to `inspect before.json --json`. Use the older spelling when the explicit
value is not listed. Both read the same existing local snapshot. A newer
help line such as `Use --format TYPE: text (default), json (compact summary), or markdown.`
advertises Markdown too, even if the literal two-word option is not printed.

If the installed inspection help also advertises
`Format aliases: terminal = text; md = markdown.`, these spellings are
equivalent to the canonical values:

- `veyrost-review inspect before.json --format terminal`
- `veyrost-review inspect before.json --format md --output inspection.md`

Use a new output file. On older revisions, use the advertised canonical
`text` or `markdown` (or default text if neither is listed). The aliases
select the same compact summary, not another evidence format. They count
as the same single format selection; do not combine an alias with a
canonical value or `--json`. A valid incomplete snapshot still exits 4.

Only human text and compact Markdown accept `--locale CODE`, and
only when that command's help lists the specific code. JSON is not
localized. Choose either `--json` or `--format json`, not both, and do
not repeat a format selection. If available, use `--quiet-save` with
`--output` and compact human text or Markdown; it does not apply to JSON.
An existing output file is never overwritten. Inspect can return 4 for a
valid incomplete snapshot while producing the same provisional summary;
it never returns a comparison gate result.

For incomplete snapshots, recent text inspection renderers display the
observed score with `grade not verified` and a provisional marker.
Older text renderers may still show the recorded letter grade beside that
marker; it does not establish a verified grade. Human presentation and
machine evidence are deliberately distinct: compact JSON retains the
recorded `score.grade` and `score.value`; check `score.provisional`
and `coverage.complete` before interpreting them. A valid structure,
integrity check or zero recorded findings does not make incomplete
coverage complete.

The compact JSON is an aggregate document: fields include
`capturedAt`, `coverage.complete`, `score.provisional` and counts.
It cannot replace the original portable snapshot for a later comparison.
A `.json` filename does not choose a format or identify which kind of
artifact you have. Retain the actual original snapshot in protected
storage and review the compact summary before sharing it.

### Optional human Markdown formats

Check the installed options independently:

```sh
veyrost-review inspect --help
veyrost-review compare --help
```

There are two different compact human-readable documents on revisions
that advertise their respective options. The filename extension does
not select either format.

- **One snapshot:** `inspect --format markdown` reuses the existing compact
  inspection heading, seven aggregate information lines and integrity
  caveat, with literal Markdown formatting. It omits individual findings,
  raw evidence and file paths, but includes recorded capture time, tool
  version, coverage, score and counts. It does not compare anything:
  exit 0 denotes a valid complete snapshot, not a passed comparison;
  exit 4 retains provisional status. Use it only if `inspect --help` lists
  `markdown` as an accepted `--format` value and the intended inspection locale (e.g. `tg`).
  If unavailable, omit the format/unsupported locale and use the original
  `inspect before.json` text or `inspect before.json --json` for canonical
  machine data. Do not combine Markdown with `--json`.
- **Two snapshots:** `compare --format summary-md` presents the aggregate
  decision, counts and before/after coverage. It retains actual comparison
  exits 0/1/4. Use it only if `compare --help` lists the format and locale.
  Otherwise choose `--format summary` or `--format summary-json` (no locale
  for JSON). In contrast, `compare --format markdown` is a *detailed*
  comparison report and may include individual evidence and relative paths.

Run only the applicable optional example, using a new output name:

```sh
veyrost-review inspect before.json --format markdown --locale tg --output inspection-tg.md
veyrost-review compare before.json after.json --format summary-md --locale tg --output comparison-tg.md
```

Check file contents and the actual exit code. Neither compact Markdown
document is an anonymized report, a full portable snapshot, or a proof
of security or general quality. Keep the original snapshots private.
Some versions use a path-free localized acknowledgment for compact saves,
but the default or English acknowledgment can reveal the output path.
If the chosen command's help explicitly lists `--quiet-save`, the option
can omit only that acknowledgment with `--output` and the supported
compact human format. Errors remain on stderr; exit 4 or (for compare)
1 still matters even when a file was saved and stdout was empty.
Keep the [exit-status handoff](exit-status-handoff.md) and [privacy guidance](privacy.md)
in mind. Older installed versions retain their supported fallback formats;
this guide does not claim newer options have shipped on their branch or
as a public npm package.

## The decision in your language

Each row is a compact decision aid. The linked quick start has the complete
commands and locale-specific explanation, including the conditional compact
single-snapshot Markdown example, without duplicating them here.

| Language / guide | Choose the smaller artifact | Read the result first |
|---|---|---|
| [English](review-languages.md#en) | One snapshot: `inspect --json`. Change decision: `--format summary-json`. Detailed review: local HTML. | Compare exit 0 is scoped to the chosen threshold; exit 4 cannot pass, even with zero threshold-matching findings. Scores are not universal certification. |
| [Тоҷикӣ](review-languages.md#tg) | Барои як сабт: `inspect --json`. Барои қарори тағйирот: `--format summary-json`. Барои ҷузъиёт: HTML-и маҳаллӣ. | Рамзи 0 танҳо гузаштани меъёри интихобшудаи муқоисаро нишон медиҳад. 4 — далел нопурра ё номувофиқ; ҳатто шумораи 0 натиҷаи гузашт нест. Хол кафолати умумии сифат нест. |
| [Русский](review-languages.md#ru) | Один снимок: `inspect --json`. Решение о правке: `--format summary-json`. Подробности: локальный HTML. | Код 0 относится только к выбранному порогу сравнения. Код 4 — неполные или несовместимые данные; даже нулевое число совпавших с порогом изменений не означает успех. Балл не является общей гарантией качества. |
| [O‘zbekcha](review-languages.md#uz) | Bitta qayd: `inspect --json`. O‘zgarish qarori: `--format summary-json`. Tafsilotlar: mahalliy HTML. | 0 kodi faqat tanlangan taqqoslash chegarasiga tegishli. 4 — dalillar to‘liq emas yoki mos kelmaydi; chegaraga yetgan holatlar nol bo‘lsa ham natija o‘tgan emas. Ball umumiy sifat kafolati emas. |
| [Türkçe](review-languages.md#tr) | Tek anlık görüntü: `inspect --json`. Değişiklik kararı: `--format summary-json`. Ayrıntılar: yerel HTML. | 0 kodu yalnızca seçilen karşılaştırma eşiği için geçerlidir. 4, eksik veya uyumsuz kanıttır; eşiğe uyan bulgu sayısı sıfır olsa bile geçiş değildir. Puan genel kalite garantisi değildir. |
| [Español](review-languages.md#es) | Una instantánea: `inspect --json`. Decisión de cambio: `--format summary-json`. Detalles: HTML local. | El código 0 se refiere al umbral de comparación elegido. 4 indica evidencia incompleta o incompatible; aunque haya cero hallazgos que alcancen el umbral, no se aprueba. La puntuación no certifica la calidad general. |
| [Français](review-languages.md#fr) | Un instantané : `inspect --json`. Décision sur une modification : `--format summary-json`. Détails : HTML local. | Le code 0 concerne le seuil de comparaison choisi. 4 signifie des éléments incomplets ou incompatibles ; même zéro constat au seuil ne vaut pas validation. Le score ne certifie pas la qualité globale. |
| [Deutsch](review-languages.md#de) | Eine Momentaufnahme: `inspect --json`. Änderungsentscheidung: `--format summary-json`. Details: lokales HTML. | Code 0 gilt nur für den gewählten Vergleichsschwellenwert. 4 bedeutet unvollständige oder inkompatible Belege; auch null Feststellungen am Schwellenwert ergeben keinen Erfolg. Die Punktzahl ist kein allgemeines Qualitätszertifikat. |
| [Português](review-languages.md#pt) | Um instantâneo: `inspect --json`. Decisão da alteração: `--format summary-json`. Detalhes: HTML local. | O código 0 refere-se ao limite escolhido na comparação. 4 indica evidência incompleta ou incompatível; nem zero constatações que atinjam o limite significa aprovação. A pontuação não certifica a qualidade geral. |
| [Italiano](review-languages.md#it) | Un’istantanea: `inspect --json`. Decisione sulla modifica: `--format summary-json`. Dettagli: HTML locale. | Il codice 0 vale per la soglia di confronto scelta; 4 indica evidenza incompleta o incompatibile, anche con zero rilievi alla soglia. Il punteggio non certifica la qualità generale. |
| [Bahasa Indonesia](review-languages.md#id) | Satu snapshot: `inspect --json`. Keputusan perubahan: `--format summary-json`. Detail: HTML lokal. | Kode 0 hanya berlaku untuk ambang perbandingan yang dipilih. 4 berarti bukti tidak lengkap atau tidak kompatibel; nol temuan yang mencapai ambang bukan kelulusan. Skor bukan sertifikasi kualitas umum. |
| [Azərbaycanca](review-languages.md#az) | Bir vəziyyət qeydi: `inspect --json`. Dəyişiklik qərarı: `--format summary-json`. Təfərrüatlar: yerli HTML. | 0 kodu yalnız seçilmiş müqayisə həddinə aiddir. 4 natamam və ya uyğunsuz sübutdur; həddə çatan tapıntıların sayı sıfır olsa belə nəticə keçmir. Bal ümumi keyfiyyət sertifikatı deyil. |
| [简体中文](review-languages.md#zh) | 单个快照：`inspect --json`。变更结论：`--format summary-json`。详细内容：本地 HTML。 | 退出码 0 仅表示通过所选比较阈值；4 表示证据不完整或不兼容，即使达到阈值的发现为零也不能通过。评分不是通用质量认证。 |
| [हिन्दी](review-languages.md#hi) | एक स्नैपशॉट: `inspect --json`। बदलाव का निर्णय: `--format summary-json`। विवरण: स्थानीय HTML। | कोड 0 चुनी तुलना सीमा तक सीमित है; 4 अपूर्ण या असंगत प्रमाण है। सीमा तक पहुँचे निष्कर्ष शून्य होने पर भी उत्तीर्ण नहीं। स्कोर सामान्य गुणवत्ता प्रमाणन नहीं है। |
| [日本語](review-languages.md#ja) | 単一スナップショット: `inspect --json`。変更の判定: `--format summary-json`。詳細: ローカル HTML。 | 終了コード 0 は選択した比較しきい値に限った結果です。4 は不完全または非互換の証拠であり、しきい値に達した指摘がゼロでも合格しません。スコアは一般的な品質認証ではありません。 |

Keep the original snapshots private and read the relevant details locally.
See [the full review guide](review.md), [CLI reference](cli-reference.md)
and [scoring](scoring.md) for the complete contract.

## Repeat the documentation check offline

From the source checkout, with Node.js installed:

```sh
node --test test/review-docs-smoke.test.js
node --test test/review-inspect-md-docs.test.js
```

The test checks all 15 quick-start anchors, fixed baseline example commands
(including the English HTML fallback for the added guides), and conditional
locale examples according to the installed command help,
including each language's optional one-snapshot Markdown example. The
separate Markdown documentation smoke runs that fixed local example only
when its installed help supports the format and locale, with explicit
old-version fallback checks. The tests run the explicit saved-artifact CLI
arguments on [frozen synthetic
snapshots](../test/fixtures/review-docs/README.md) only. It checks HTML
document language, unchanged JSON aggregate fields, complete and incomplete
exit behavior (including a disabled threshold), the two excerpts above,
and that inputs remain unchanged and existing output is not overwritten.
The Markdown smoke accepts a prior installed revision with no such format
or a newer one that lists it. For an explicitly pinned prior/no-format or
new-format version, set `VEYROST_MARKDOWN_DOCS_EXPECT=0` or `1`
respectively. The latter requires 15 locales by default; select an exactly
12-locale older package with `VEYROST_MARKDOWN_DOCS_EXPECT_LOCALES=12`.
The test requires the stated capability rather than silently reducing
coverage. It recognizes both the older Markdown-only option and the new
explicit format-list help. For an explicitly pinned package, set
`VEYROST_INSPECT_FORMAT_DOCS_EXPECT=0` (no text/json aliases) or `1`
(both aliases present); the latter must produce byte-identical default
text and compact JSON results for both complete and incomplete snapshots.
A missing or unsupported language must retain the actual older fallback,
not pretend that a localized output was generated. To check an explicitly selected local installed review command
against these docs without combining independent branches, provide its
absolute path through `VEYROST_LOCALIZED_DOCS_TEST_REVIEW_BIN`.
Set `VEYROST_LOCALIZED_DOCS_EXPECT_HTML` to the exact expected HTML locale
count (9, 12 or 15) and `VEYROST_LOCALIZED_DOCS_EXPECT_TEXT` to the exact
human-readable review count (0 for earlier English-only help, 9, 12 or 15).
The test compares help with that registry and exercises both accepted and
rejected choices; the docs do not require every version to support 15. It reuses the existing frozen complete and
incomplete inputs. The optional local package portability check also runs
the focused smoke through its freshly installed launcher.
No shell example from the documentation is executed dynamically; no
project is created or scanned, and no network access or dependencies are
needed. This is a source/CLI documentation regression, not a browser,
native-speaker, security or general project-quality assessment. The
fixture and test belong to the source checkout, not the installed runtime.
