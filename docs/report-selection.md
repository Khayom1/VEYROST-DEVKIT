# Choose the right review artifact

Use this page after installing VEYROST-DEVKIT and obtaining two existing
local snapshots. It is a decision guide, not another capture tutorial.
For copyable commands with a translated explanation, see the
[12-language quick start](review-languages.md).
For the exact installed options, use `veyrost-review inspect --help` and
`veyrost-review compare --help`. If compact Markdown (`summary-md`) or a
preferred human-readable locale is not listed, use the existing compact
summary or canonical JSON instead. Translated documentation is not a claim
that every installed version has all 12 display locales.

## What question are you answering?

| Question | Artifact to choose | What stays in the artifact |
|---|---|---|
| Is this one saved snapshot structurally valid, and what coverage does it record? | `inspect`, or `inspect --json` for a script | Capture time, tool/version, coverage and counts, score/grade; no individual findings or file paths. This is not a comparison. |
| Does this change pass the selected review threshold? | `compare --format summary` for a reader, `compare --format summary-json` for a machine | Aggregate decision, score, counts, before/after coverage and reason codes. No individual evidence or paths. |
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

## The decision in your language

Each row is a compact decision aid. The linked quick start has the complete
commands and locale-specific explanation, without duplicating them here.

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

Keep the original snapshots private and read the relevant details locally.
See [the full review guide](review.md), [CLI reference](cli-reference.md)
and [scoring](scoring.md) for the complete contract.

## Repeat the documentation check offline

From the source checkout, with Node.js installed:

```sh
node --test test/review-docs-smoke.test.js
```

The test checks all 12 quick-start anchors, fixed baseline example commands
(including the English HTML fallback for the added guides), and conditional
locale examples according to the installed command help,
then runs the explicit saved-artifact CLI arguments on [frozen synthetic
snapshots](../test/fixtures/review-docs/README.md) only. It checks HTML
document language, unchanged JSON aggregate fields, complete and incomplete
exit behavior (including a disabled threshold), the two excerpts above,
and that inputs remain unchanged and existing output is not overwritten.
No shell example from the documentation is executed dynamically; no
project is created or scanned, and no network access or dependencies are
needed. This is a source/CLI documentation regression, not a browser,
native-speaker, security or general project-quality assessment. The
fixture and test belong to the source checkout, not the installed runtime.
