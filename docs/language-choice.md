# Choose a language supported by your installed CLI

Return to [Start here](start-here.md) or the [local saved-review quick start](review-languages.md).
This page helps you choose a language **before** reading or sharing a report.
It is a separate guide, not a capture, scan, network operation or translation
service.

The language list in documentation is not a guarantee that an older
installed package offers every locale for every report format. A locale
code for compact human review may be unavailable for detailed HTML.

## Check the actual installed commands

First use these help commands, without supplying a project or an artifact:

```sh
veyrost-review --help
veyrost-review inspect --help
veyrost-review compare --help
```

If the top-level help lists `guide`, check its command-specific help:

```sh
veyrost-review guide --help
```

Only when that help explicitly advertises `--locales`, run the following
local, fixed language chooser:

```sh
veyrost-review guide --locales
```

The chooser displays installed language names and codes, with independent
**Compact review** and **HTML** columns. It reads no snapshots or project
files, writes no report and does not execute examples. Exit 0 means only
that this list was printed.

## Read the two columns

- **Compact review = yes:** the selected code works for the local guide,
  compact inspection text or optional inspection Markdown, and compact
  comparison summary or summary Markdown. On your installed revision,
  confirm the actual format is listed in its command-specific help.
- **HTML = yes:** the selected code works for the translated HTML report
  interface. Individual evidence and finding text are not translated.
- **HTML = no:** choose a supported HTML locale explicitly, such as
  `en` for English. The report command does not silently substitute a
  different language. For instance, a package may list Japanese
  (`ja`) as compact `yes`, HTML `no`; this is an example of a possible
  installed capability, not a claim that every release has that matrix.
- **Compact review = no:** use a supported locale if that command accepts
  the locale option. On an older command without the option, omit it
  for the default English text. JSON formats use canonical field names
  and values; do not add `--locale` to JSON.

The CLI codes and HTML language metadata are not interchangeable. Use
`uz`, `az` and `zh` when listed as command options, not the document
language tags `uz-Latn`, `az-Latn` or `zh-Hans`. Never infer a valid
alias from a language name. The commands use the code printed by help
or the chooser.

If an older package has no `guide` command, or its help does not list
`--locales`, skip the chooser. Inspect the actual `inspect --help` and
`compare --help` locale/format descriptions separately. Use the
[artifact selection guide](report-selection.md) and the existing English
text or canonical JSON if localized output is unavailable.

## Choose your language

In each row, keep the exact code and read the installed English column
labels. Follow the corresponding translated instructions for safe local
examples. The following explanations cover 15 languages; they do not claim
15 display locales on every installed version.

| Language / quick start | CLI code | How to choose the output |
|---|---|---|
| [English](review-languages.md#en) | `en` | Read the actual `Compact review` and `HTML` columns. `yes` supports the format; `no` means choose a supported code such as `en` explicitly. If the chooser is absent, use each command's help. JSON has no locale option. |
| [Тоҷикӣ](review-languages.md#tg) | `tg` | Сутунҳои воқеии `Compact review` ва `HTML`-ро хонед. `yes` — формат дастгирӣ мешавад; `no` — рамзи дастгиришуда, масалан `en`-ро худ интихоб кунед. Агар интихобкунанда набошад, дастури ҳар фармонро бинед. Барои JSON забон интихоб намешавад. |
| [Русский](review-languages.md#ru) | `ru` | Проверьте фактические столбцы `Compact review` и `HTML`. `yes` означает поддержку формата; при `no` явно выберите доступный код, например `en`. Если списка нет, смотрите справку соответствующей команды. Для JSON язык не выбирается. |
| [O‘zbekcha](review-languages.md#uz) | `uz` | Haqiqiy `Compact review` va `HTML` ustunlarini tekshiring. `yes` format mavjudligini, `no` esa `en` kabi mavjud kodni o‘zingiz tanlashingizni bildiradi. Ro‘yxat bo‘lmasa, har bir buyruq yordamiga qarang. JSON uchun til tanlanmaydi. |
| [Türkçe](review-languages.md#tr) | `tr` | Gerçek `Compact review` ve `HTML` sütunlarına bakın. `yes` biçimin desteklendiğini gösterir; `no` ise `en` gibi desteklenen bir kodu açıkça seçmeniz gerektiğini belirtir. Liste yoksa ilgili komutun yardımını kullanın. JSON için dil seçilmez. |
| [Español](review-languages.md#es) | `es` | Revisa las columnas reales `Compact review` y `HTML`. `yes` indica compatibilidad; con `no`, elige explícitamente un código disponible como `en`. Si no existe el selector, consulta la ayuda de cada comando. JSON no admite idioma. |
| [Français](review-languages.md#fr) | `fr` | Consultez les colonnes réelles `Compact review` et `HTML`. `yes` indique que le format est pris en charge ; avec `no`, choisissez explicitement un code disponible comme `en`. Sans sélecteur, consultez l'aide de chaque commande. JSON n'accepte pas de langue. |
| [Deutsch](review-languages.md#de) | `de` | Prüfe die tatsächlichen Spalten `Compact review` und `HTML`. `yes` bedeutet Unterstützung; bei `no` einen verfügbaren Code wie `en` ausdrücklich wählen. Fehlt die Auswahl, nutze die jeweilige Befehlshilfe. JSON hat keine Sprachoption. |
| [Português](review-languages.md#pt) | `pt` | Confira as colunas reais `Compact review` e `HTML`. `yes` indica suporte; com `no`, escolha explicitamente um código disponível, como `en`. Se não houver seletor, consulte a ajuda de cada comando. JSON não aceita idioma. |
| [Italiano](review-languages.md#it) | `it` | Controlla le colonne effettive `Compact review` e `HTML`. `yes` indica il supporto; con `no` scegli esplicitamente un codice disponibile come `en`. Se il selettore manca, consulta l'aiuto dei singoli comandi. JSON non accetta la lingua. |
| [Bahasa Indonesia](review-languages.md#id) | `id` | Periksa kolom aktual `Compact review` dan `HTML`. `yes` berarti format didukung; jika `no`, pilih kode yang tersedia seperti `en` secara eksplisit. Jika pemilih tidak ada, baca bantuan setiap perintah. JSON tidak menerima pilihan bahasa. |
| [Azərbaycanca](review-languages.md#az) | `az` | Həqiqi `Compact review` və `HTML` sütunlarına baxın. `yes` formatın dəstəkləndiyini bildirir; `no` olduqda `en` kimi mövcud kodu açıq şəkildə seçin. Siyahı yoxdursa hər əmrin köməyinə baxın. JSON üçün dil seçilmir. |
| [简体中文](review-languages.md#zh) | `zh` | 查看实际的 `Compact review` 和 `HTML` 两列。`yes` 表示支持该格式；`no` 时请明确选择受支持的代码，例如 `en`。没有选择器时查阅各命令的帮助。JSON 不接受语言选项。 |
| [हिन्दी](review-languages.md#hi) | `hi` | वास्तविक `Compact review` और `HTML` कॉलम देखें। `yes` प्रारूप के समर्थन का संकेत है; `no` होने पर `en` जैसे समर्थित कोड को स्पष्ट रूप से चुनें। चयनकर्ता न हो तो हर कमांड की मदद देखें। JSON में भाषा विकल्प नहीं है। |
| [日本語](review-languages.md#ja) | `ja` | 実際の `Compact review` と `HTML` の列を確認してください。`yes` は対応、`no` の場合は `en` など対応するコードを明示的に選びます。選択一覧がない版では各コマンドのヘルプを参照します。JSON は言語オプションを受け付けません。 |

Keep detailed reports and original snapshots private. Read the actual
[exit status](exit-status-handoff.md) and [privacy guidance](privacy.md)
before sharing aggregate results. The interface language never changes
the captured coverage or comparison decision.

## Repeat the offline chooser check

From the source checkout with Node.js installed:

```sh
node --test test/review-language-choice-docs.test.js
```

This documentation test checks the exact inert help/chooser arguments
and navigation for 15 languages. When the installed CLI has the new
chooser, it verifies its rows against that CLI's actual guide,
inspection and comparison help, and checks the language-specific guide
examples. On a prior CLI without the chooser or guide, it proves the
unavailable command is rejected and checks the existing help/fallback.
A small local stored-artifact fixture tests the explicit language
selection and English fallback; there is no new evidence capture.

For an explicitly pinned newer or older package, set
`VEYROST_LANGUAGE_CHOICE_EXPECT=1` or `0` respectively. The test requires
that exact chooser availability rather than silently skipping it.
`VEYROST_LANGUAGE_CHOICE_EXPECT_HTML` accepts an exact HTML locale count
(9, 12 or 15) and `VEYROST_LANGUAGE_CHOICE_EXPECT_COMPACT` an exact compact
locale count (0 for the earlier English-only help, 9, 12 or 15).
Use `VEYROST_LANGUAGE_CHOICE_TEST_REVIEW_BIN` with an absolute local installed
launcher to check a separately packed revision. These are source/CLI
checks on ordinary synthetic artifacts, not a test of native translation
quality, every browser or every OS.
