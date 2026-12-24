# Start here — VEYROST-DEVKIT

[English](#en) · [Тоҷикӣ](#tg) · [Русский](#ru) · [O‘zbekcha](#uz) · [Türkçe](#tr) · [Español](#es) · [Français](#fr) · [Deutsch](#de) · [Português](#pt) · [Italiano](#it) · [Bahasa Indonesia](#id) · [Azərbaycanca](#az) · [简体中文](#zh) · [हिन्दी](#hi) · [日本語](#ja)

This is an orientation for readers and new contributors, before installing
the tool or making any report. You can read it without running a command.
The linked quick starts are for people with existing saved snapshots.
Documentation covers 15 languages; available HTML and human CLI display
locales may differ by installed revision. Check command help before using
localized report options. The new guides include an English fallback.
[Choose an installed output language](language-choice.md) before using localized commands.
[Choose explicit inspection formats](report-selection.md#explicit-one-snapshot-output-choices) when your installed help advertises them.

Retain the result when handing off a saved review:
[POSIX and PowerShell exit-status guide](exit-status-handoff.md).

## en

**English — what is this project?**

- VEYROST-DEVKIT is an open-source local repository maintenance and change
  review tool. It performs a bounded set of hygiene checks and a deliberately
  limited inspection of selected text, separates existing problems from
  regressions in a comparison, and reports its coverage. It does not execute
  repository code, replace real tests or certify security/quality.
- Processing happens locally without an account, API key or required runtime
  package downloads. Portable snapshots omit source text and credential
  values, but paths, scores and other evidence can remain sensitive; the
  full local report can contain an absolute path. Nothing is uploaded by the
  tool. See [privacy](privacy.md).
- If you decide to try it, use [source installation](../README.md#install-from-source)
  with Node.js 18 or newer. Acquiring the source may require internet; once
  obtained it can be run or packed/installed offline. No public npm release is
  claimed. Start with the [safe help checks](#local-help-checks), then the
  [localized review quick start](review-languages.md#en) and
  [artifact choice guide](report-selection.md#the-decision-in-your-language).
- Want to contribute? Read [the contributor guide](../CONTRIBUTING.md), choose a
  focused docs or test issue, and use the [synthetic documentation regression](report-selection.md#repeat-the-documentation-check-offline).
  Do not attach actual private reports or credentials to a public issue.

## tg

**Тоҷикӣ — ин лоиҳа чист?**

- VEYROST-DEVKIT абзори маҳаллии дорои рамзи кушода барои нигоҳдории анбори код ва баррасии тағйирот аст. Санҷишҳои маҳдуди тартиби лоиҳа ва матни интихобшударо анҷом медиҳад, мушкилоти мавҷударо аз бадшавии нав ҷудо мекунад ва фарогириро нишон медиҳад. Коди лоиҳаро иҷро намекунад, ҷойгузини тестҳои воқеӣ ё кафолати амнияту сифат нест.
- Кор дар дастгоҳи худ, бе ҳисоб, калиди API ва бастаҳои иловагии ҳатмии иҷроӣ мегузарад. Сабти интиқолшаванда матни аслӣ ва арзиши маълумоти махфиро надорад, аммо роҳҳои файлҳо, холҳо ва далелҳои дигар ҳанӯз метавонанд махфӣ бошанд; ҳисоботи маҳаллии пурра метавонад роҳи мутлақ дошта бошад. Абзор худкор чизе намефиристад. [Махфият](privacy.md)-ро хонед.
- Агар хоҳед санҷед, [насб аз манбаъ](../README.md#install-from-source) бо Node.js 18 ё навтар дастрас аст. Гирифтани манбаъ метавонад интернет талаб кунад; баъди гирифтани он иҷро ё насб аз бастаи маҳаллӣ офлайн мешавад. Нашри оммавӣ дар npm тасдиқ нашудааст. Аз [санҷиши дастур](#local-help-checks), баъд [роҳнамои тоҷикӣ](review-languages.md#tg) ва [интихоби ҳисобот](report-selection.md#the-decision-in-your-language) оғоз кунед.
- Барои саҳмгузорӣ [қоидаҳои саҳмгузорӣ](../CONTRIBUTING.md)-ро хонед, масъалаи хурди ҳуҷҷат ё тест интихоб кунед ва [тести ҳуҷҷат бо намунаи сохта](report-selection.md#repeat-the-documentation-check-offline)-ро истифода баред. Ҳисоботи хусусӣ ё маълумоти махфиро ба issue-и оммавӣ замима накунед.

## ru

**Русский — что это за проект?**

- VEYROST-DEVKIT — открытый локальный инструмент для обслуживания репозиториев и сравнения изменений. Он выполняет ограниченные проверки гигиены и выбранного текста, отделяет прежние замечания от новых регрессий и сообщает охват. Он не исполняет код проекта, не заменяет реальные тесты и не сертифицирует безопасность или качество.
- Обработка локальная, без аккаунта, ключа API и обязательных дополнительных пакетов для выполнения. Переносимый снимок не содержит исходного текста или значений секретов, но пути, баллы и другие данные могут быть конфиденциальными; полный локальный отчёт может содержать абсолютный путь. Инструмент ничего не выгружает. См. [конфиденциальность](privacy.md).
- Начните с [установки из исходников](../README.md#install-from-source) и Node.js 18 или новее. Первоначальная загрузка может требовать интернет; после получения исходников возможен локальный запуск или офлайн-установка пакета. Публичный выпуск npm не заявлен. Проверьте [справку](#local-help-checks), затем [быстрый старт на русском](review-languages.md#ru) и [выбор отчёта](report-selection.md#the-decision-in-your-language).
- Для участия прочитайте [правила вклада](../CONTRIBUTING.md), выберите небольшую задачу по документации или тестам и используйте [синтетический тест документации](report-selection.md#repeat-the-documentation-check-offline). Не прикладывайте реальные частные отчёты или секреты к публичным задачам.

## uz

**O‘zbekcha — bu qanday loyiha?**

- VEYROST-DEVKIT — repozitoriyni yuritish va o‘zgarishlarni ko‘rib chiqish uchun ochiq kodli mahalliy vosita. Cheklangan loyiha tartibi va tanlangan matn tekshiruvlarini bajaradi, avvalgi muammolarni yangi yomonlashuvlardan ajratadi va qamrovni ko‘rsatadi. Loyiha kodini bajarmaydi, haqiqiy sinovlar o‘rnini bosmaydi va xavfsizlik yoki sifatni kafolatlamaydi.
- Ishlov berish mahalliy, hisob, API kaliti va majburiy qo‘shimcha ijro paketlarisiz. Ko‘chma holat nusxasida asl matn va maxfiy qiymatlar yo‘q, lekin yo‘llar, ballar va boshqa dalillar maxfiy bo‘lishi mumkin; to‘liq mahalliy hisobot mutlaq yo‘lni o‘z ichiga olishi mumkin. Vosita hech narsa yuklamaydi. [Maxfiylik](privacy.md).
- Sinab ko‘rish uchun Node.js 18 yoki yangiroq bilan [manbadan o‘rnatish](../README.md#install-from-source) yo‘riqnomasini o‘qing. Manbani yuklash internet talab qilishi mumkin; undan so‘ng mahalliy ishga tushirish yoki paketdan oflayn o‘rnatish mumkin. Ommaviy npm relizi e’lon qilinmagan. Avval [yordam buyruqlari](#local-help-checks), keyin [o‘zbekcha tezkor qo‘llanma](review-languages.md#uz) va [hisobot tanlash](report-selection.md#the-decision-in-your-language).
- Hissa qo‘shish uchun [qoidalar](../CONTRIBUTING.md) bilan tanishing, kichik hujjat yoki sinov vazifasini tanlang va [sun’iy hujjat sinovidan](report-selection.md#repeat-the-documentation-check-offline) foydalaning. Haqiqiy maxfiy hisobotlar yoki sirlarni ochiq vazifaga qo‘shmang.

## tr

**Türkçe — bu proje nedir?**

- VEYROST-DEVKIT, depo bakımı ve değişiklik incelemesi için açık kaynaklı yerel bir araçtır. Sınırlı düzen ve seçili metin denetimleri yapar, mevcut bulguları yeni gerilemelerden ayırır ve kapsamı bildirir. Proje kodunu çalıştırmaz, gerçek testlerin yerine geçmez veya güvenlik/kalite sertifikası vermez.
- İşleme yereldir; hesap, API anahtarı veya zorunlu ek çalışma zamanı paketi gerekmez. Taşınabilir anlık görüntüler kaynak metni ve gizli değerleri içermez; ancak yollar, puanlar ve başka kanıtlar özel olabilir. Tam yerel rapor mutlak yol içerebilir. Araç hiçbir şeyi yüklemez. [Gizlilik](privacy.md).
- Denemek için Node.js 18 veya yenisiyle [kaynaktan kurulum](../README.md#install-from-source) adımlarına bakın. Kaynağı edinmek internet gerektirebilir; sonrasında yerel çalıştırma veya paketten çevrimdışı kurulum mümkündür. Herkese açık npm yayını iddiası yoktur. Önce [yardım denetimi](#local-help-checks), sonra [Türkçe hızlı başlangıç](review-languages.md#tr) ve [rapor seçimi](report-selection.md#the-decision-in-your-language).
- Katkı için [katkı rehberini](../CONTRIBUTING.md) okuyun, küçük bir dokümantasyon veya test konusu seçin ve [sentetik belge testini](report-selection.md#repeat-the-documentation-check-offline) kullanın. Gerçek özel raporları ya da gizli bilgileri herkese açık bir kayda eklemeyin.

## es

**Español — ¿qué es este proyecto?**

- VEYROST-DEVKIT es una herramienta local de código abierto para mantenimiento de repositorios y revisión de cambios. Realiza comprobaciones limitadas de higiene y texto seleccionado, distingue problemas existentes de regresiones nuevas y declara su cobertura. No ejecuta el código del proyecto, sustituye pruebas reales ni certifica la seguridad o calidad.
- El procesamiento es local, sin cuenta, clave API ni paquetes adicionales obligatorios de ejecución. Las instantáneas portátiles omiten el texto fuente y los valores de credenciales, pero las rutas, puntuaciones y otros datos pueden ser privados; el informe local completo puede incluir una ruta absoluta. La herramienta no sube datos. [Privacidad](privacy.md).
- Para probarla, usa Node.js 18 o posterior y la [instalación desde código fuente](../README.md#install-from-source). Conseguir el código puede requerir internet; tras obtenerlo, puedes ejecutarlo o instalar el paquete sin conexión. No se afirma que exista una publicación en npm. Revisa [la ayuda](#local-help-checks), después [el inicio rápido en español](review-languages.md#es) y [la elección de informe](report-selection.md#the-decision-in-your-language).
- Para contribuir, consulta [las instrucciones](../CONTRIBUTING.md), elige un cambio pequeño de documentación o pruebas y usa [la prueba de documentación sintética](report-selection.md#repeat-the-documentation-check-offline). No adjuntes informes privados reales ni credenciales a una incidencia pública.

## fr

**Français — quel est ce projet ?**

- VEYROST-DEVKIT est un outil local et libre de maintenance des dépôts et d’examen des modifications. Il effectue des vérifications limitées d’hygiène et de texte sélectionné, distingue les constats existants des nouvelles régressions et indique le périmètre couvert. Il n’exécute pas le code du projet, ne remplace pas de vrais tests et ne certifie ni sécurité ni qualité.
- Le traitement est local, sans compte, clé API ni paquet d’exécution supplémentaire obligatoire. Les instantanés portables omettent le texte source et les valeurs de secrets, mais les chemins, scores et autres éléments peuvent être confidentiels ; le rapport local complet peut contenir un chemin absolu. L’outil ne transmet rien. [Confidentialité](privacy.md).
- Pour l’essayer, utilisez Node.js 18 ou plus récent et [l’installation depuis les sources](../README.md#install-from-source). Obtenir les sources peut nécessiter Internet ; ensuite, l’exécution ou l’installation du paquet local peut se faire hors ligne. Aucune publication publique sur npm n’est revendiquée. Consultez [l’aide](#local-help-checks), puis [le démarrage en français](review-languages.md#fr) et [le choix du rapport](report-selection.md#the-decision-in-your-language).
- Pour contribuer, lisez [les règles de contribution](../CONTRIBUTING.md), choisissez une tâche limitée de documentation ou de test et utilisez [le test de documentation synthétique](report-selection.md#repeat-the-documentation-check-offline). Ne joignez ni rapport privé réel ni secret à un ticket public.

## de

**Deutsch — was ist dieses Projekt?**

- VEYROST-DEVKIT ist ein lokales Open-Source-Werkzeug für Repository-Pflege und Änderungsprüfung. Es führt begrenzte Hygieneprüfungen sowie Prüfungen ausgewählter Texte durch, trennt vorhandene Feststellungen von neuen Verschlechterungen und zeigt die Abdeckung. Es führt keinen Projektcode aus, ersetzt keine echten Tests und zertifiziert weder Sicherheit noch Qualität.
- Die Verarbeitung erfolgt lokal, ohne Konto, API-Schlüssel oder verpflichtende zusätzliche Laufzeitpakete. Portable Momentaufnahmen lassen Quelltext und Geheimniswerte weg; Pfade, Punktzahlen und andere Belege können trotzdem vertraulich sein. Der vollständige lokale Bericht kann einen absoluten Pfad enthalten. Das Werkzeug lädt nichts hoch. [Datenschutz](privacy.md).
- Zum Ausprobieren verwenden Sie Node.js 18 oder neuer und [Installation aus dem Quellcode](../README.md#install-from-source). Das Beschaffen der Quellen kann Internet erfordern; danach ist lokales Ausführen oder die Offline-Installation des Pakets möglich. Eine öffentliche npm-Veröffentlichung wird nicht behauptet. Prüfen Sie [die Hilfe](#local-help-checks), dann [den deutschen Schnelleinstieg](review-languages.md#de) und [die Berichtsauswahl](report-selection.md#the-decision-in-your-language).
- Lesen Sie für Beiträge [die Mitwirkungsregeln](../CONTRIBUTING.md), wählen Sie eine kleine Dokumentations- oder Testaufgabe und nutzen Sie [den synthetischen Dokumentationstest](report-selection.md#repeat-the-documentation-check-offline). Fügen Sie einem öffentlichen Ticket keine echten privaten Berichte oder Zugangsdaten bei.

## pt

**Português — o que é este projeto?**

- VEYROST-DEVKIT é uma ferramenta local de código aberto para manutenção de repositórios e revisão de alterações. Faz verificações limitadas de higiene e texto selecionado, separa problemas existentes de novas regressões e informa a cobertura. Não executa código do projeto, substitui testes reais ou certifica segurança e qualidade.
- O processamento é local, sem conta, chave de API ou pacotes adicionais obrigatórios de execução. Os instantâneos portáteis omitem texto-fonte e valores de credenciais, mas caminhos, pontuações e outras informações podem ser privados; o relatório local completo pode conter caminho absoluto. A ferramenta não envia dados. [Privacidade](privacy.md).
- Para experimentar, use Node.js 18 ou mais recente e [instalação a partir do código-fonte](../README.md#install-from-source). Obter o código pode exigir internet; depois, a execução ou a instalação do pacote local pode ser offline. Não se afirma que haja publicação no npm. Confira [a ajuda](#local-help-checks), depois [o início rápido em português](review-languages.md#pt) e [a escolha de relatório](report-selection.md#the-decision-in-your-language).
- Para contribuir, leia [as instruções de contribuição](../CONTRIBUTING.md), escolha uma tarefa pequena de documentação ou teste e use [o teste de documentação sintética](report-selection.md#repeat-the-documentation-check-offline). Não anexe relatórios privados reais ou credenciais a uma questão pública.


## it

**Italiano — che cos'è questo progetto?**

- VEYROST-DEVKIT è uno strumento locale open source per la manutenzione dei repository e la revisione delle modifiche. Esegue controlli limitati di manutenzione e del testo selezionato, distingue i problemi esistenti dalle nuove regressioni e indica la copertura. Non esegue il codice del progetto, non sostituisce i test reali e non certifica sicurezza o qualità.
- L'elaborazione avviene in locale, senza account, chiave API o pacchetti di esecuzione aggiuntivi obbligatori. Le istantanee portatili omettono il codice sorgente e i valori delle credenziali, ma percorsi, punteggi e altre informazioni possono essere riservati; il rapporto locale completo può contenere un percorso assoluto. Lo strumento non carica dati. Leggi [privacy](privacy.md).
- Per provarlo, usa Node.js 18 o successivo e [l'installazione dal sorgente](../README.md#install-from-source). Ottenere il sorgente può richiedere Internet; dopo, l'esecuzione o l'installazione del pacchetto locale può avvenire offline. Non si dichiara una pubblicazione pubblica su npm. Inizia dalle [verifiche della guida](#local-help-checks), poi dalla [guida rapida in italiano](review-languages.md#it) e dalla [scelta del rapporto](report-selection.md#the-decision-in-your-language). La traduzione della documentazione non garantisce la disponibilità della stessa lingua nella versione installata.
- Per contribuire, leggi [le istruzioni](../CONTRIBUTING.md), scegli una modifica mirata di documentazione o test e usa [il test di documentazione con dati sintetici](report-selection.md#repeat-the-documentation-check-offline). Non allegare rapporti privati reali o credenziali a una segnalazione pubblica.

## id

**Bahasa Indonesia — apa proyek ini?**

- VEYROST-DEVKIT adalah alat lokal sumber terbuka untuk pemeliharaan repositori dan peninjauan perubahan. Alat ini menjalankan pemeriksaan terbatas terhadap kerapian proyek dan teks terpilih, membedakan masalah yang sudah ada dari regresi baru, dan melaporkan cakupan. Alat ini tidak menjalankan kode proyek, menggantikan pengujian nyata, atau memberikan sertifikasi keamanan dan kualitas.
- Pemrosesan berlangsung secara lokal tanpa akun, kunci API, atau paket runtime tambahan yang wajib. Snapshot portabel tidak memuat teks sumber maupun nilai kredensial, tetapi jalur berkas, skor, dan bukti lainnya dapat bersifat pribadi; laporan lokal lengkap dapat memuat jalur absolut. Alat ini tidak mengunggah data. Baca [privasi](privacy.md).
- Untuk mencoba, gunakan Node.js 18 atau lebih baru dan [pemasangan dari sumber](../README.md#install-from-source). Mendapatkan sumber mungkin memerlukan internet; setelah itu, program dapat dijalankan atau paket lokal dipasang secara offline. Tidak ada klaim rilis npm publik. Mulailah dengan [pemeriksaan bantuan](#local-help-checks), lalu [panduan singkat bahasa Indonesia](review-languages.md#id) dan [pemilihan laporan](report-selection.md#the-decision-in-your-language). Bahasa dokumentasi tidak menjamin bahasa antarmuka yang sama tersedia pada versi terpasang.
- Untuk berkontribusi, baca [panduan kontribusi](../CONTRIBUTING.md), pilih tugas kecil dokumentasi atau pengujian, dan gunakan [pengujian dokumentasi dengan data sintetis](report-selection.md#repeat-the-documentation-check-offline). Jangan lampirkan laporan pribadi nyata atau kredensial pada isu publik.

## az

**Azərbaycanca — bu layihə nədir?**

- VEYROST-DEVKIT repozitorilərin saxlanması və dəyişikliklərin nəzərdən keçirilməsi üçün açıq mənbəli yerli alətdir. Layihənin nizamı və seçilmiş mətn üzrə məhdud yoxlamalar aparır, mövcud problemləri yeni pisləşmələrdən ayırır və əhatəni göstərir. Layihə kodunu icra etmir, real testləri əvəzləmir, təhlükəsizlik və keyfiyyəti sertifikatlaşdırmır.
- Emal yerli aparılır; hesab, API açarı və əlavə məcburi icra paketləri tələb olunmur. Daşına bilən vəziyyət qeydlərində mənbə mətni və məxfi giriş məlumatlarının dəyərləri saxlanmır, lakin fayl yolları, ballar və digər məlumatlar məxfi ola bilər. Tam yerli hesabatda mütləq yol ola bilər. Alət məlumatı yükləmir. [Məxfilik](privacy.md) bölməsini oxuyun.
- Sınamaq üçün Node.js 18 və ya daha yeni versiya ilə [mənbə kodundan quraşdırmanı](../README.md#install-from-source) seçin. Mənbə kodunu əldə etmək internet tələb edə bilər; sonra yerli işlətmək və ya paketi oflayn quraşdırmaq mümkündür. Açıq npm buraxılışı iddia edilmir. Əvvəl [kömək əmrlərini](#local-help-checks), sonra [azərbaycanca qısa bələdçini](review-languages.md#az) və [hesabat seçimini](report-selection.md#the-decision-in-your-language) oxuyun. Sənədlərin dili quraşdırılmış versiyada həmin interfeys dilinin mövcudluğuna zəmanət vermir.
- Töhfə vermək üçün [töhfə qaydalarını](../CONTRIBUTING.md) oxuyun, kiçik sənəd və ya test tapşırığı seçin və [sintetik sənəd testindən](report-selection.md#repeat-the-documentation-check-offline) istifadə edin. İctimai məsələyə real məxfi hesabat və ya giriş məlumatları əlavə etməyin.

## zh

**简体中文 — 这是什么项目？**

- VEYROST-DEVKIT 是用于仓库维护和变更审查的开源本地工具。它执行有限的项目规范及选定文本检查，区分已有问题和新增退化，并报告覆盖范围。它不执行项目代码，不替代实际测试，也不提供安全或质量认证。
- 处理在本地完成，不需要账户、API 密钥或额外的必装运行时软件包。可移植快照不包含源文本和凭据的实际值，但文件路径、评分和其他证据仍可能涉及隐私；完整的本地报告可能包含绝对路径。工具不会上传数据。参阅[隐私说明](privacy.md)。
- 如需试用，请准备 Node.js 18 或更高版本，并按[从源码安装](../README.md#install-from-source)操作。获取源码可能需要网络；获取后可在本地运行或离线安装软件包。这里不声称已在 npm 上公开发布。先查看[本地帮助](#local-help-checks)，再阅读[中文快速入门](review-languages.md#zh)和[报告选择指南](report-selection.md#the-decision-in-your-language)。文档语言不代表已安装版本支持该显示语言。
- 如需贡献，请阅读[贡献指南](../CONTRIBUTING.md)，选择一个范围明确的文档或测试改进，并使用[合成文档测试](report-selection.md#repeat-the-documentation-check-offline)。不要在公开问题中附上真实的私人报告或凭据。

## hi

**हिन्दी — यह प्रोजेक्ट क्या है?**

- VEYROST-DEVKIT रिपॉज़िटरी के रखरखाव और परिवर्तनों की समीक्षा का खुला स्रोत स्थानीय टूल है। यह परियोजना की सुव्यवस्था और चुने गए पाठ की सीमित जाँच करता है, मौजूदा समस्याओं को नए बिगाड़ से अलग करता है और कवरेज बताता है। यह परियोजना का कोड नहीं चलाता, वास्तविक परीक्षणों की जगह नहीं लेता और सुरक्षा या गुणवत्ता का प्रमाणपत्र नहीं देता।
- प्रोसेसिंग स्थानीय है; खाता, API कुंजी या अतिरिक्त अनिवार्य रनटाइम पैकेज नहीं चाहिए। पोर्टेबल स्नैपशॉट में स्रोत पाठ और गोपनीय क्रेडेंशियल के मान नहीं होते, पर पथ, स्कोर और दूसरे प्रमाण निजी हो सकते हैं; पूरी स्थानीय रिपोर्ट में निरपेक्ष पथ हो सकता है। टूल डेटा अपलोड नहीं करता। [गोपनीयता](privacy.md) पढ़ें।
- आज़माने के लिए Node.js 18 या नया संस्करण लें और [स्रोत से इंस्टॉल](../README.md#install-from-source) करने के निर्देश देखें। स्रोत प्राप्त करने में इंटरनेट लग सकता है; फिर स्थानीय उपयोग या ऑफ़लाइन पैकेज इंस्टॉल संभव है। सार्वजनिक npm रिलीज़ का दावा नहीं है। पहले [स्थानीय सहायता](#local-help-checks) जाँचें, फिर [हिन्दी त्वरित मार्गदर्शिका](review-languages.md#hi) और [रिपोर्ट का चयन](report-selection.md#the-decision-in-your-language) देखें। दस्तावेज़ की भाषा इंस्टॉल किए गए संस्करण में उसी भाषा की गारंटी नहीं है।
- योगदान के लिए [योगदान निर्देश](../CONTRIBUTING.md) पढ़ें, दस्तावेज़ या परीक्षण का सीमित सुधार चुनें और [कृत्रिम दस्तावेज़ परीक्षण](report-selection.md#repeat-the-documentation-check-offline) चलाएँ। सार्वजनिक इश्यू में वास्तविक निजी रिपोर्ट या क्रेडेंशियल न जोड़ें।

## ja

**日本語 — このプロジェクトについて**

- VEYROST-DEVKIT はリポジトリの保守と変更レビューを行うオープンソースのローカルツールです。プロジェクトの整備状況や選択されたテキストを限定的に確認し、既存の問題と新たな悪化を区別して対象範囲を報告します。プロジェクトのコードを実行せず、実際のテストの代わりにも、セキュリティや品質の認証にもなりません。
- 処理はローカルで行われ、アカウント、APIキー、追加の必須ランタイムパッケージは不要です。ポータブルなスナップショットはソーステキストや認証情報の値を含みませんが、パスやスコアなどの記録は機密情報になり得ます。完全なローカルレポートには絶対パスが含まれる場合があります。ツールはデータをアップロードしません。[プライバシー](privacy.md)を確認してください。
- 試すには Node.js 18 以降を用意し、[ソースからのインストール](../README.md#install-from-source)を参照してください。ソースの取得にはネット接続が必要な場合がありますが、取得後はローカル実行やパッケージのオフラインインストールが可能です。npmでの一般公開リリースを主張していません。まず[ローカルヘルプ](#local-help-checks)、次に[日本語クイックスタート](review-languages.md#ja)と[レポートの選び方](report-selection.md#the-decision-in-your-language)を確認します。文書の言語がインストール済みバージョンで使えるとは限りません。
- 貢献する場合は[貢献ガイド](../CONTRIBUTING.md)を読み、文書またはテストの小さな改善を選んで[合成データによる文書テスト](report-selection.md#repeat-the-documentation-check-offline)を使用してください。公開の課題に実際の機密レポートや認証情報を添付しないでください。

## Local help checks

After using the linked source installation instructions, check the actual
installed version and available commands without pointing either command at
a project:

```sh
veyrost-devkit --version
veyrost-review --version
veyrost-devkit --help
veyrost-review --help
```

If you already have the complete source checkout and Node.js installed, the
same safe checks are available from the source directory, without an npm
installation:

```sh
node src/cli.js --version
node src/review-cli.js --version
node src/cli.js --help
node src/review-cli.js --help
```

These commands display the tool version and English CLI help only. They
do not inspect a project, capture a snapshot or install a dependency.
Before relying on a new example, check its subcommand's installed help.
The repository documents a Node.js 18 compatibility floor and validated
Linux x64 and offline Chromium runs; these checks do not certify every
platform or browser. Read [the dated acceptance record](benchmark.md) for
specific observed revisions, platforms and limitations. For a
local package with spaces or Cyrillic filenames, see
[the offline package portability check](package-portability.md). Then refer to
[the main README](../README.md) for the current source instructions.
