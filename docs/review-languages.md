# Local review quick-start / Быстрый старт / Роҳнамои кӯтоҳ

[English](#en) · [Тоҷикӣ](#tg) · [Русский](#ru) · [O‘zbekcha](#uz) · [Türkçe](#tr) · [Español](#es) · [Français](#fr) · [Deutsch](#de) · [Português](#pt)

[Choose which artifact to share and read the gate first](report-selection.md#the-decision-in-your-language) — concise guidance in the same nine languages.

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
