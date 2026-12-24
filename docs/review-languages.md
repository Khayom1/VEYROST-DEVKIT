# Local review quick-start / Быстрый старт / Роҳнамои кӯтоҳ

[English](#en) · [Тоҷикӣ](#tg) · [Русский](#ru) · [O‘zbekcha](#uz) · [Türkçe](#tr) · [Español](#es) · [Français](#fr) · [Deutsch](#de) · [Português](#pt) · [Italiano](#it) · [Bahasa Indonesia](#id) · [Azərbaycanca](#az)

[Choose which artifact to share and read the gate first](report-selection.md#the-decision-in-your-language) — concise guidance in the same 12 documentation languages.

These guides do not add runtime translations. Check the installed
`veyrost-review compare --help` and `veyrost-review inspect --help` for
format-specific locale choices; older versions may list fewer languages.
The three added guides include working English HTML fallback commands and
separate localized examples to use only when the installed help lists them.
The optional one-snapshot Markdown examples below require actual installed
`inspect --help` to advertise `--format markdown` and the selected locale.
If absent, use the original text or JSON. This is distinct from a comparison's
compact `summary-md` and its detailed `markdown` formats.

## en

**English**

After installing VEYROST-DEVKIT, open a terminal in the local artifact directory containing two saved snapshots, `before.json` (trusted baseline) and `after.json` (candidate). See [how to capture snapshots](review.md#capture-change-compare). You do not need the original project to inspect or compare saved snapshots.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale en --output review-en.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-en.json
```

Open `review-en.html` in a local browser. This choice sets the HTML interface language, not the language of individual finding titles, explanations or recommendations (which remain English). `summary-en.json` has the same stable machine-readable field names and values regardless of the HTML language; it omits individual findings and paths.

Run commands separately if you are checking exit codes. Inspect validates the saved evidence; exit 0 is not a gate result. For compare, 0 means the change passed the chosen regression gate, 1 means regressions met the threshold, 4 means incomplete or incompatible evidence, and 2 means invalid input or arguments. A report can be saved on 1 or 4. Changing the HTML language does not change the decision. Use fresh output names: the tool will not overwrite files. Review every artifact before sharing; even aggregate scores/counts may be sensitive.

For a compact Markdown document about **one** saved snapshot, run the following only if `veyrost-review inspect --help` lists both `--format markdown` and `en`. It is not a comparison; exit 4 is still provisional. Otherwise use `inspect before.json` or `inspect before.json --json`. For two snapshots, choose `compare --format summary-md` only if its own help lists it. Review the time, score and counts before sharing.

```sh
veyrost-review inspect before.json --format markdown --locale en --output inspection-en.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## tg

**Тоҷикӣ**

Пас аз насби VEYROST-DEVKIT терминалро дар ҷузвдони маҳаллие кушоед, ки ду сабти ҳифзшуда дар он ҳастанд: `before.json` (асоси боэътимоди муқоиса) ва `after.json` (нусхаи нав барои баррасӣ). Тарзи сабтро дар [роҳнамои асосӣ](review.md#capture-change-compare) бинед. Барои тафтиш ё муқоисаи ин ду сабт худи лоиҳаи аслӣ лозим нест.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale tg --output review-tg.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-tg.json
```

`review-tg.html`-ро дар браузери маҳаллӣ кушоед. Танҳо забони интерфейси HTML тоҷикӣ мешавад; ном, шарҳ ва тавсияҳои ҳар як натиҷаи алоҳидаи санҷиш ба англисӣ мемонанд. Номҳо ва арзишҳои майдонҳои мошинхон дар `summary-tg.json` аз забони HTML вобаста нестанд; рӯйхати натиҷаҳои алоҳида ва роҳҳои файлҳо дар он нестанд.

Барои санҷидани рамзҳои анҷом фармонҳоро алоҳида иҷро кунед. `inspect` сабти ҳифзшударо месанҷад; рамзи 0 маънои гузаштани муқоисаро надорад. Дар муқоиса 0 — тағйирот аз меъёри интихобшуда гузашт; 1 — мушкилиҳои нав ё бадтаршуда ба ҳадди интихобшуда расиданд; 4 — далелҳо нопурра ё номувофиқанд; 2 — вуруд ё аргумент нодуруст аст. Дар ҳолати 1 ё 4 низ гузориш метавонад ҳифз шавад. Забони HTML қарорро тағйир намедиҳад. Барои ҳар баромад номи нави файл истифода баред: файлҳои мавҷуда бознависӣ намешаванд. Пеш аз мубодила ҳар файлро баррасӣ кунед; ҳатто холҳо ва шумораҳои умумӣ метавонанд махфӣ бошанд.

Барои ҳуҷҷати кӯтоҳи Markdown аз **як** сабти ҳифзшуда, фармони поёнро танҳо агар `veyrost-review inspect --help` ҳам `--format markdown` ва ҳам `tg`-ро нишон диҳад, иҷро кунед. Ин муқоиса нест; рамзи 4 ҳанӯз натиҷаи муваққатӣ аст. Дар акси ҳол `inspect before.json` ё `inspect before.json --json`-ро истифода баред. Барои ду сабт `compare --format summary-md`-ро танҳо агар дастураш нишон диҳад, интихоб кунед. Пеш аз мубодила вақт, хол ва шумораҳоро санҷед.

```sh
veyrost-review inspect before.json --format markdown --locale tg --output inspection-tg.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## ru

**Русский**

После установки VEYROST-DEVKIT откройте терминал в локальной папке с двумя сохранёнными снимками: `before.json` (доверенная базовая версия) и `after.json` (проверяемая версия). См. [как создать снимки](review.md#capture-change-compare). Для проверки и сравнения сохранённых снимков исходный проект не нужен.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale ru --output review-ru.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-ru.json
```

Откройте `review-ru.html` в локальном браузере. Выбранный язык относится к интерфейсу HTML; заголовки, объяснения и рекомендации отдельных результатов проверки остаются на английском. В `summary-ru.json` имена и значения машиночитаемых полей не зависят от языка HTML; отдельных результатов и путей в нём нет.

Выполняйте команды по отдельности, чтобы проверять коды завершения. `inspect` проверяет сохранённые данные; код 0 не означает прохождение сравнения. Для `compare`: 0 — изменение прошло выбранный порог проверки регрессий, 1 — регрессии достигли порога, 4 — данные неполны или несовместимы, 2 — неверный ввод или аргументы. При кодах 1 и 4 отчёт также может быть сохранён. Язык HTML не меняет решение. Используйте новые имена файлов: существующие файлы не перезаписываются. Проверяйте содержимое перед передачей; даже сводные баллы и количества могут быть конфиденциальны.

Для компактного Markdown-документа об **одном** сохранённом снимке выполните команду ниже, только если `veyrost-review inspect --help` содержит `--format markdown` и `ru`. Это не сравнение; код 4 остаётся предварительным результатом. Иначе используйте `inspect before.json` или `inspect before.json --json`. Для двух снимков выберите `compare --format summary-md` только при наличии в его справке. Перед передачей проверьте время, балл и числа.

```sh
veyrost-review inspect before.json --format markdown --locale ru --output inspection-ru.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## uz

**O‘zbekcha (lotin yozuvi)**

VEYROST-DEVKIT o‘rnatilgach, ikkita saqlangan holat nusxasi joylashgan mahalliy papkada terminalni oching: `before.json` (ishonchli boshlang‘ich holat) va `after.json` (tekshiriladigan holat). [Holat nusxalarini olish tartibi](review.md#capture-change-compare) bilan tanishing. Saqlangan holat nusxalarini tekshirish va taqqoslash uchun asl loyiha kerak emas.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale uz --output review-uz.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-uz.json
```

`review-uz.html` faylini mahalliy brauzerda oching. Tanlov HTML interfeysi tilini belgilaydi; alohida tekshiruv natijalarining sarlavhalari, izohlari va tavsiyalari ingliz tilida qoladi. `summary-uz.json` faylidagi mashinada o‘qiladigan maydon nomlari va qiymatlari HTML tiliga bog‘liq emas; unda alohida natijalar va fayl yo‘llari yo‘q.

Chiqish kodlarini tekshirish uchun buyruqlarni alohida bajaring. `inspect` saqlangan dalilni tekshiradi; 0 kodi taqqoslashdan o‘tganlikni anglatmaydi. `compare` uchun 0 — o‘zgarish tanlangan regressiya tekshiruvidan o‘tdi, 1 — regressiyalar belgilangan chegaraga yetdi, 4 — dalillar to‘liq emas yoki bir-biriga mos emas, 2 — kirish ma’lumoti yoki argumentlar noto‘g‘ri. 1 yoki 4 kodi bilan ham hisobot saqlanishi mumkin. HTML tili qarorni o‘zgartirmaydi. Yangi fayl nomlaridan foydalaning: mavjud fayllar ustiga yozilmaydi. Ulashishdan oldin har bir faylni ko‘rib chiqing; umumiy ball va sonlar ham maxfiy bo‘lishi mumkin.

**Bitta** saqlangan holat nusxasi haqida ixcham Markdown hujjati kerak bo‘lsa, quyidagi buyruqni faqat `veyrost-review inspect --help` da `--format markdown` va `uz` ko‘rsatilganda bajaring. Bu taqqoslash emas; 4 kodi dastlabki natija bo‘lib qoladi. Aks holda `inspect before.json` yoki `inspect before.json --json` dan foydalaning. Ikki nusxa uchun `compare --format summary-md` ni faqat yordamida ko‘rsatilgan bo‘lsa tanlang. Ulashishdan oldin vaqt, ball va sonlarni tekshiring.

```sh
veyrost-review inspect before.json --format markdown --locale uz --output inspection-uz.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## tr

**Türkçe**

VEYROST-DEVKIT'i kurduktan sonra kayıtlı iki anlık görüntüyü içeren yerel klasörde terminali açın: `before.json` (güvenilen başlangıç durumu) ve `after.json` (incelenecek sürüm). [Anlık görüntü alma adımlarına](review.md#capture-change-compare) bakın. Kayıtlı görüntüleri doğrulamak ve karşılaştırmak için özgün proje gerekmez.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale tr --output review-tr.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-tr.json
```

`review-tr.html` dosyasını yerel tarayıcıda açın. Seçim HTML arayüzünün dilini belirler; tekil bulguların başlıkları, açıklamaları ve önerileri İngilizce kalır. `summary-tr.json` içindeki makinece okunabilir alan adları ve değerler HTML dilinden bağımsızdır; tekil bulgular ve dosya yolları bu özette yer almaz.

Çıkış kodlarını denetlemek için komutları ayrı ayrı çalıştırın. `inspect` kayıtlı kanıtı doğrular; 0 kodu karşılaştırmanın başarılı olduğu anlamına gelmez. `compare` için 0 — değişiklik seçilen regresyon denetiminden geçti, 1 — regresyonlar eşiğe ulaştı, 4 — kanıt eksik veya uyumsuz, 2 — geçersiz girdi veya bağımsız değişken. 1 veya 4 kodunda da rapor kaydedilmiş olabilir. HTML dili kararı değiştirmez. Yeni dosya adları kullanın; mevcut dosyaların üzerine yazılmaz. Paylaşmadan önce her dosyayı gözden geçirin; toplam puanlar ve sayılar bile hassas olabilir.

**Tek** bir kayıt için kısa Markdown belgesi istiyorsanız, yalnızca `veyrost-review inspect --help` hem `--format markdown` hem de `tr` seçeneklerini gösteriyorsa aşağıdaki komutu çalıştırın. Bu karşılaştırma değildir; 4 kodu geçici sonucu belirtir. Aksi halde `inspect before.json` veya `inspect before.json --json` kullanın. İki kayıt için `compare --format summary-md` seçeneğini yalnızca kendi yardımında varsa seçin. Paylaşmadan önce zaman, puan ve sayıları gözden geçirin.

```sh
veyrost-review inspect before.json --format markdown --locale tr --output inspection-tr.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## es

**Español**

Tras instalar VEYROST-DEVKIT, abra una terminal en la carpeta local que contiene dos capturas guardadas: `before.json` (referencia de confianza) y `after.json` (versión que se va a revisar). Consulte [cómo crear las capturas](review.md#capture-change-compare). No hace falta el proyecto original para comprobar y comparar capturas guardadas.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale es --output review-es.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-es.json
```

Abra `review-es.html` en un navegador local. La selección determina el idioma de la interfaz HTML; los títulos, explicaciones y recomendaciones de cada hallazgo permanecen en inglés. Los nombres y valores de los campos legibles por máquinas de `summary-es.json` no dependen del idioma HTML; el resumen omite los hallazgos individuales y las rutas.

Ejecute los comandos por separado para comprobar los códigos de salida. `inspect` valida la evidencia guardada; el código 0 no significa que se haya superado la comparación. En `compare`, 0 significa que el cambio supera el control de regresiones elegido, 1 que las regresiones alcanzan el umbral, 4 que la evidencia está incompleta o es incompatible y 2 que la entrada o los argumentos no son válidos. También puede guardarse un informe con 1 o 4. El idioma HTML no modifica la decisión. Use nombres de archivo nuevos: no se sobrescriben los existentes. Revise cada archivo antes de compartirlo; incluso las puntuaciones y los recuentos agregados pueden ser confidenciales.

Para un documento Markdown compacto sobre **una** instantánea guardada, ejecuta lo siguiente solo si `veyrost-review inspect --help` incluye `--format markdown` y `es`. No es una comparación; el código 4 sigue siendo provisional. Si no, usa `inspect before.json` o `inspect before.json --json`. Para dos instantáneas, elige `compare --format summary-md` solo si aparece en su propia ayuda. Revisa la fecha, puntuación y cifras antes de compartir.

```sh
veyrost-review inspect before.json --format markdown --locale es --output inspection-es.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## fr

**Français**

Après l’installation de VEYROST-DEVKIT, ouvrez un terminal dans le dossier local contenant deux instantanés enregistrés : `before.json` (référence de confiance) et `after.json` (version à examiner). Consultez [les étapes de capture](review.md#capture-change-compare). Le projet d’origine n’est pas nécessaire pour vérifier et comparer les instantanés enregistrés.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale fr --output review-fr.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-fr.json
```

Ouvrez `review-fr.html` dans un navigateur local. Le choix détermine la langue de l’interface HTML ; les titres, explications et recommandations des constats individuels restent en anglais. Les noms et valeurs des champs lisibles par machine de `summary-fr.json` sont indépendants de la langue HTML ; le résumé omet les constats individuels et les chemins des fichiers.

Exécutez les commandes séparément pour vérifier les codes de sortie. `inspect` valide les preuves enregistrées ; le code 0 ne signifie pas que la comparaison a réussi. Pour `compare` : 0 indique que la modification a passé le contrôle de régression choisi, 1 que des régressions ont atteint le seuil, 4 que les preuves sont incomplètes ou incompatibles, 2 que les données d’entrée ou arguments sont invalides. Un rapport peut également être enregistré avec les codes 1 ou 4. La langue HTML ne modifie pas la décision. Choisissez de nouveaux noms de fichiers : les fichiers existants ne sont pas écrasés. Vérifiez chaque fichier avant de le partager ; même les scores et totaux agrégés peuvent être confidentiels.

Pour un document Markdown compact sur **un** instantané enregistré, lancez la commande ci-dessous seulement si `veyrost-review inspect --help` propose `--format markdown` et `fr`. Ce n’est pas une comparaison ; le code 4 reste provisoire. Sinon, utilisez `inspect before.json` ou `inspect before.json --json`. Pour deux instantanés, choisissez `compare --format summary-md` uniquement si son aide l’indique. Relisez l’heure, le score et les nombres avant de partager.

```sh
veyrost-review inspect before.json --format markdown --locale fr --output inspection-fr.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## de

**Deutsch**

Öffnen Sie nach der Installation von VEYROST-DEVKIT ein Terminal im lokalen Ordner mit zwei gespeicherten Momentaufnahmen: `before.json` (vertrauenswürdige Ausgangsbasis) und `after.json` (zu prüfender Stand). Informationen zur [Erstellung von Momentaufnahmen](review.md#capture-change-compare) finden Sie im Hauptleitfaden. Zum Überprüfen und Vergleichen gespeicherter Momentaufnahmen ist das ursprüngliche Projekt nicht erforderlich.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale de --output review-de.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-de.json
```

Öffnen Sie `review-de.html` in einem lokalen Browser. Die Auswahl bestimmt die Sprache der HTML-Oberfläche; Titel, Erläuterungen und Empfehlungen einzelner Befunde bleiben englisch. Die maschinenlesbaren Feldnamen und Werte in `summary-de.json` sind unabhängig von der HTML-Sprache; einzelne Befunde und Dateipfade fehlen in dieser Zusammenfassung.

Führen Sie die Befehle einzeln aus, um ihre Exitcodes zu prüfen. `inspect` validiert die gespeicherten Belege; Exitcode 0 bedeutet nicht, dass der Vergleich bestanden wurde. Bei `compare` bedeutet 0, dass die Änderung die gewählte Regressionsprüfung bestanden hat; 1, dass Regressionen den Schwellenwert erreicht haben; 4, dass die Belege unvollständig oder inkompatibel sind; 2, dass Eingaben oder Argumente ungültig sind. Auch bei 1 oder 4 kann ein Bericht gespeichert werden. Die HTML-Sprache ändert die Entscheidung nicht. Verwenden Sie neue Dateinamen: Vorhandene Dateien werden nicht überschrieben. Prüfen Sie jede Datei vor der Weitergabe; auch zusammengefasste Punktzahlen und Anzahlen können vertraulich sein.

Für ein kompaktes Markdown-Dokument zu **einer** gespeicherten Momentaufnahme führe den folgenden Befehl nur aus, wenn `veyrost-review inspect --help` sowohl `--format markdown` als auch `de` nennt. Dies ist kein Vergleich; Code 4 bleibt vorläufig. Verwende sonst `inspect before.json` oder `inspect before.json --json`. Für zwei Momentaufnahmen wähle `compare --format summary-md` nur, wenn dessen Hilfe es aufführt. Prüfe Zeit, Punktzahl und Zahlen vor dem Teilen.

```sh
veyrost-review inspect before.json --format markdown --locale de --output inspection-de.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## pt

**Português**

Depois de instalar o VEYROST-DEVKIT, abra um terminal na pasta local com dois instantâneos guardados: `before.json` (referência de confiança) e `after.json` (versão a rever). Consulte [como criar os instantâneos](review.md#capture-change-compare). Não precisa do projeto original para verificar e comparar os instantâneos guardados.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale pt --output review-pt.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-pt.json
```

Abra `review-pt.html` num navegador local. A escolha determina o idioma da interface HTML; os títulos, explicações e recomendações de cada constatação permanecem em inglês. Os nomes e valores dos campos legíveis por máquina em `summary-pt.json` não dependem do idioma HTML; o resumo omite as constatações individuais e os caminhos dos ficheiros.

Execute os comandos separadamente para verificar os códigos de saída. `inspect` valida as evidências guardadas; o código 0 não significa que a comparação tenha sido aprovada. Em `compare`, 0 significa que a alteração passou a verificação de regressões escolhida; 1, que as regressões atingiram o limiar; 4, que as evidências estão incompletas ou são incompatíveis; 2, que a entrada ou os argumentos são inválidos. Também é possível guardar um relatório com 1 ou 4. O idioma HTML não altera a decisão. Use novos nomes de ficheiros: os existentes não são substituídos. Reveja cada ficheiro antes de o partilhar; até as pontuações e contagens agregadas podem ser confidenciais.

Para um documento Markdown compacto de **um** instantâneo salvo, execute o comando abaixo somente se `veyrost-review inspect --help` listar `--format markdown` e `pt`. Não é uma comparação; o código 4 continua provisório. Caso contrário, use `inspect before.json` ou `inspect before.json --json`. Para dois instantâneos, escolha `compare --format summary-md` apenas se a ajuda dele listar a opção. Revise data, pontuação e números antes de compartilhar.

```sh
veyrost-review inspect before.json --format markdown --locale pt --output inspection-pt.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## it

**Italiano**

Dopo aver installato VEYROST-DEVKIT, apri un terminale nella cartella locale con due istantanee salvate, `before.json` (base attendibile) e `after.json` (versione candidata). Consulta [come acquisire le istantanee](review.md#capture-change-compare). Per ispezionarle o confrontarle non serve il progetto originale.

Verifica le lingue disponibili in `veyrost-review compare --help` e `veyrost-review inspect --help`. I comandi seguenti usano l'interfaccia HTML inglese compatibile con le versioni precedenti e un riepilogo JSON canonico.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale en --output review-it-en.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-it.json
```

Se la guida di compare elenca `it` per HTML, puoi creare invece il rapporto in italiano:

```sh
veyrost-review compare before.json after.json --fail-on high --format html --locale it --output review-it.html
```

Se la guida del rispettivo comando elenca `it` per inspect e per i formati summary/summary-md, puoi anche usare questi riepiloghi leggibili:

```sh
veyrost-review inspect before.json --locale it
veyrost-review compare before.json after.json --fail-on high --format summary --locale it
veyrost-review compare before.json after.json --fail-on high --format summary-md --locale it
```

Apri `review-it-en.html` (o `review-it.html` se creato in italiano) nel browser locale. Solo l'interfaccia HTML è tradotta; i singoli rilievi, le spiegazioni e le raccomandazioni rimangono in inglese. `summary-it.json` conserva nomi e valori canonici, senza rilievi individuali e percorsi. Non aggiungere --locale ai formati JSON.

Esegui ogni comando separatamente per leggere il codice di uscita. Inspect con 0 valida una copertura dichiarata completa, non un esito di confronto; compare 0 significa che non vi sono regressioni che raggiungano la soglia scelta, 1 significa che la soglia è raggiunta, 4 evidenza incompleta o incompatibile, 2 input o argomenti non validi. Un rapporto può essere salvato anche con 1 o 4. La lingua non cambia l'esito. Scegli nomi nuovi: i file esistenti non sono sovrascritti. Verifica ogni file prima di condividerlo: anche conteggi e punteggi aggregati possono essere riservati.

Per un documento Markdown compatto su **una** istantanea salvata, esegui il comando seguente solo se `veyrost-review inspect --help` elenca `--format markdown` e `it`. Non è un confronto; il codice 4 resta provvisorio. Altrimenti usa `inspect before.json` o `inspect before.json --json`. Per due istantanee scegli `compare --format summary-md` solo se compare nella relativa guida. Controlla ora, punteggio e conteggi prima di condividere.

```sh
veyrost-review inspect before.json --format markdown --locale it --output inspection-it.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## id

**Bahasa Indonesia**

Setelah memasang VEYROST-DEVKIT, buka terminal di folder artefak lokal yang berisi dua snapshot tersimpan, `before.json` (dasar tepercaya) dan `after.json` (versi yang ditinjau). Lihat [cara mengambil snapshot](review.md#capture-change-compare). Proyek asli tidak diperlukan untuk memeriksa atau membandingkan snapshot tersimpan.

Periksa pilihan bahasa pada `veyrost-review compare --help` dan `veyrost-review inspect --help`. Perintah berikut menggunakan antarmuka HTML bahasa Inggris yang kompatibel dengan versi sebelumnya dan ringkasan JSON kanonis.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale en --output review-id-en.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-id.json
```

Jika bantuan compare mencantumkan `id` untuk HTML, Anda dapat membuat laporan berbahasa Indonesia sebagai gantinya:

```sh
veyrost-review compare before.json after.json --fail-on high --format html --locale id --output review-id.html
```

Jika bantuan masing-masing perintah mencantumkan `id` untuk inspect dan format summary/summary-md, Anda juga dapat memakai ringkasan yang mudah dibaca ini:

```sh
veyrost-review inspect before.json --locale id
veyrost-review compare before.json after.json --fail-on high --format summary --locale id
veyrost-review compare before.json after.json --fail-on high --format summary-md --locale id
```

Buka `review-id-en.html` (atau `review-id.html` jika dibuat) di browser lokal. Hanya antarmuka HTML yang diterjemahkan; temuan individual, penjelasan, dan rekomendasi tetap berbahasa Inggris. `summary-id.json` mempertahankan nama dan nilai bidang kanonis, tanpa temuan individual atau jalur berkas. Jangan tambahkan --locale pada format JSON.

Jalankan perintah secara terpisah untuk membaca kode keluar. Inspect dengan 0 menunjukkan cakupan yang dinyatakan lengkap, bukan keputusan perbandingan. Untuk compare, 0 berarti tidak ada regresi yang mencapai ambang terpilih, 1 berarti ambang tercapai, 4 bukti tidak lengkap atau tidak kompatibel, dan 2 masukan atau argumen tidak valid. Laporan dapat tersimpan pada 1 atau 4. Bahasa tidak mengubah keputusan. Gunakan nama berkas baru: berkas yang ada tidak ditimpa. Tinjau berkas sebelum membagikan; skor dan jumlah agregat pun dapat bersifat pribadi.

Untuk dokumen Markdown ringkas tentang **satu** snapshot tersimpan, jalankan perintah di bawah hanya jika `veyrost-review inspect --help` mencantumkan `--format markdown` dan `id`. Ini bukan perbandingan; kode 4 masih bersifat sementara. Jika tidak tersedia, gunakan `inspect before.json` atau `inspect before.json --json`. Untuk dua snapshot, pilih `compare --format summary-md` hanya jika tercantum pada bantuan perintah tersebut. Tinjau waktu, skor, dan jumlah sebelum berbagi.

```sh
veyrost-review inspect before.json --format markdown --locale id --output inspection-id.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)

## az

**Azərbaycanca (latın qrafikası)**

VEYROST-DEVKIT-i quraşdırdıqdan sonra iki saxlanmış vəziyyət qeydi olan yerli qovluqda terminalı açın: `before.json` (etibarlı əsas) və `after.json` (nəzərdən keçirilən versiya). [Vəziyyət qeydlərinin yaradılmasına](review.md#capture-change-compare) baxın. Saxlanmış qeydləri yoxlamaq və müqayisə etmək üçün ilkin layihə tələb olunmur.

`veyrost-review compare --help` və `veyrost-review inspect --help` əmrlərində mövcud dilləri yoxlayın. Aşağıdakı əmrlər əvvəlki versiyalarla uyğun olan ingiliscə HTML interfeysindən və kanonik JSON xülasəsindən istifadə edir.

```sh
veyrost-review inspect before.json
veyrost-review inspect after.json
veyrost-review compare before.json after.json --fail-on high --format html --locale en --output review-az-en.html
veyrost-review compare before.json after.json --fail-on high --format summary-json --output summary-az.json
```

Compare köməyi HTML üçün `az` dilini göstərirsə, bunun əvəzinə azərbaycanca hesabat yarada bilərsiniz:

```sh
veyrost-review compare before.json after.json --fail-on high --format html --locale az --output review-az.html
```

Müvafiq əmrlərin köməyi inspect və summary/summary-md formatları üçün `az` dilini göstərirsə, bu oxuna bilən xülasələrdən də istifadə edə bilərsiniz:

```sh
veyrost-review inspect before.json --locale az
veyrost-review compare before.json after.json --fail-on high --format summary --locale az
veyrost-review compare before.json after.json --fail-on high --format summary-md --locale az
```

`review-az-en.html` faylını (və ya yaradılıbsa `review-az.html` faylını) yerli brauzerdə açın. Yalnız HTML interfeysi tərcümə olunur; ayrı-ayrı tapıntılar, izahlar və tövsiyələr ingiliscə qalır. `summary-az.json` sahələrin kanonik ad və dəyərlərini saxlayır; ayrı-ayrı tapıntılar və fayl yolları daxil edilmir. JSON formatlarına --locale əlavə etməyin.

Çıxış kodunu oxumaq üçün əmrləri ayrıca icra edin. Inspect üçün 0 elan edilmiş əhatənin tam olduğunu göstərir, müqayisə qərarı deyil. Compare üçün 0 seçilmiş həddə çatan pisləşmənin olmadığını, 1 həddə çatıldığını, 4 sübutların natamam və ya uyğunsuz olduğunu, 2 giriş və ya arqumentin etibarsız olduğunu bildirir. 1 və ya 4 olduqda da hesabat saxlanıla bilər. Dil qərarı dəyişdirmir. Yeni fayl adlarından istifadə edin: mövcud fayllar əvəzlənmir. Paylaşmazdan əvvəl hər faylı nəzərdən keçirin; ümumi ballar və saylar da məxfi ola bilər.

**Bir** saxlanmış vəziyyət qeydi üzrə yığcam Markdown sənədi üçün aşağıdakı əmri yalnız `veyrost-review inspect --help` həm `--format markdown`, həm də `az` seçimini göstərirsə icra edin. Bu müqayisə deyil; 4 kodu ilkin nəticə olaraq qalır. Əks halda `inspect before.json` və ya `inspect before.json --json` istifadə edin. İki qeyd üçün `compare --format summary-md` yalnız öz köməyində göstərilirsə seçin. Paylaşmazdan əvvəl vaxt, bal və sayları nəzərdən keçirin.

```sh
veyrost-review inspect before.json --format markdown --locale az --output inspection-az.md
```

[Markdown](report-selection.md#optional-human-markdown-formats) · [Exit status](exit-status-handoff.md)
