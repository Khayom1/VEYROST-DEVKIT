import { reviewText } from "./review-locale.js";
import { safeMarkdown } from "./review-render.js";

// Inspect-specific presentation strings. Existing snapshot fields and canonical
// coverage/grade codes are never translation keys or recomputed.
const inspectionLabels = {
  tg: ["Сабти ҳолати VEYROST", "Вақти сабт (UTC)", "Абзор", "мувофиқи қоидаҳои эълоншуда", "Файлҳои хондашуда", "байт", "Хол", "МУВАҚҚАТӢ", "Натиҷаҳои сабтшуда", "Мушкилоти сабтшудаи фарогирӣ", "Сохтор ва якпорчагии сабт дуруст аст. Ин аслӣ будани онро тасдиқ намекунад ва муқоиса намегузаронад."],
  ru: ["Снимок VEYROST", "Время снимка (UTC)", "Инструмент", "в рамках заявленной политики", "Прочитано файлов", "байт", "Балл", "ПРЕДВАРИТЕЛЬНЫЙ", "Зафиксировано замечаний", "Зафиксировано проблем охвата", "Структура и целостность снимка действительны. Это не подтверждает его подлинность и не выполняет сравнение."],
  uz: ["VEYROST holat nusxasi", "Qayd vaqti (UTC)", "Vosita", "e’lon qilingan siyosat doirasida", "O‘qilgan fayllar", "bayt", "Ball", "DASTLABKI", "Qayd etilgan holatlar", "Qamrov bo‘yicha qayd etilgan muammolar", "Holat nusxasining tuzilishi va yaxlitligi to‘g‘ri. Bu uning haqiqiyligini tasdiqlamaydi va taqqoslashni bajarmaydi."],
  tr: ["VEYROST anlık görüntüsü", "Kayıt zamanı (UTC)", "Araç", "belirtilen politika kapsamında", "Okunan dosyalar", "bayt", "Puan", "GEÇİCİ", "Kaydedilen bulgular", "Kaydedilen kapsam sorunları", "Anlık görüntünün yapısı ve bütünlüğü geçerli. Bu, özgünlüğünü doğrulamaz ve bir karşılaştırma çalıştırmaz."],
  es: ["Instantánea VEYROST", "Captura (UTC)", "Herramienta", "según la política declarada", "Archivos leídos", "bytes", "Puntuación", "PROVISIONAL", "Hallazgos registrados", "Problemas de cobertura registrados", "La estructura y la integridad de la instantánea son válidas. Esto no verifica su autenticidad ni ejecuta una comparación."],
  fr: ["Instantané VEYROST", "Capture (UTC)", "Outil", "selon la politique déclarée", "Fichiers lus", "octets", "Score", "PROVISOIRE", "Constats enregistrés", "Problèmes de couverture enregistrés", "La structure et l’intégrité de l’instantané sont valides. Cela ne vérifie pas son authenticité et ne lance aucune comparaison."],
  de: ["VEYROST-Momentaufnahme", "Erfassung (UTC)", "Werkzeug", "gemäß der angegebenen Prüfregelung", "Gelesene Dateien", "Bytes", "Punktzahl", "VORLÄUFIG", "Erfasste Feststellungen", "Erfasste Abdeckungsprobleme", "Struktur und Integrität der Momentaufnahme sind gültig. Dies bestätigt nicht ihre Authentizität und führt keinen Vergleich durch."],
  pt: ["Instantâneo VEYROST", "Captura (UTC)", "Ferramenta", "segundo a política declarada", "Arquivos lidos", "bytes", "Pontuação", "PROVISÓRIA", "Constatações registradas", "Problemas de cobertura registrados", "A estrutura e a integridade do instantâneo são válidas. Isso não verifica sua autenticidade nem executa uma comparação."],
  it: ["Istantanea VEYROST", "Acquisizione (UTC)", "Strumento", "secondo la politica dichiarata", "File letti", "byte", "Punteggio", "PROVVISORIO", "Rilievi registrati", "Problemi di copertura registrati", "La struttura e l’integrità dell’istantanea sono valide. Questo non ne verifica l’autenticità né esegue un confronto."],
  id: ["Snapshot VEYROST", "Waktu pengambilan (UTC)", "Alat", "sesuai kebijakan yang dinyatakan", "Berkas dibaca", "byte", "Skor", "SEMENTARA", "Temuan tercatat", "Masalah cakupan tercatat", "Struktur dan integritas snapshot valid. Ini tidak membuktikan keasliannya atau menjalankan perbandingan."],
  az: ["VEYROST vəziyyət qeydi", "Qeyd vaxtı (UTC)", "Alət", "elan edilmiş qaydaya uyğun", "Oxunmuş fayllar", "bayt", "Bal", "İLKİN", "Qeydə alınmış tapıntılar", "Qeydə alınmış əhatə problemləri", "Vəziyyət qeydinin quruluşu və bütövlüyü etibarlıdır. Bu, onun həqiqiliyini təsdiqləmir və müqayisə aparmır."],
  zh: ["VEYROST 快照", "捕获时间 (UTC)", "工具", "符合声明的策略", "已读取文件", "字节", "评分", "暂定", "已记录的发现", "已记录的覆盖范围问题", "快照结构和完整性有效。这并不验证其真实性，也没有执行比较。"],
  hi: ["VEYROST स्नैपशॉट", "कैप्चर समय (UTC)", "टूल", "घोषित नीति के अनुसार", "पढ़ी गई फ़ाइलें", "बाइट", "स्कोर", "अस्थायी", "दर्ज निष्कर्ष", "दर्ज कवरेज समस्याएँ", "स्नैपशॉट की संरचना और अखंडता मान्य हैं। इससे उसकी प्रामाणिकता सत्यापित नहीं होती और कोई तुलना नहीं की जाती।"],
  ja: ["VEYROST スナップショット", "取得時刻 (UTC)", "ツール", "宣言されたポリシーに基づく", "読み込んだファイル", "バイト", "スコア", "暫定", "記録済みの指摘", "記録済みの対象範囲の問題", "スナップショットの構造と整合性は有効です。真正性を確認するものではなく、比較も実行しません。"]
};

function renderLocalizedInspection(report, locale) {
  const [heading, captured, toolLabel, scope, filesLabel, byteUnit, scoreLabel,
    provisional, findingsLabel, issuesLabel, caveat] = inspectionLabels[locale];
  const { generatedAt, tool, version, coverage, summary } = report;
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  const coverageStatus = reviewText(locale, coverage.complete ? "COMPLETE" : "INCOMPLETE");
  return [
    heading,
    captured + ": " + generatedAt,
    toolLabel + ": " + tool + " " + version,
    reviewText(locale, "Coverage") + ": " + coverageStatus + (coverage.complete ? " " + scope : ""),
    filesLabel + ": " + filesRead + "/" + filesDiscovered + " · " + bytesRead + " " + byteUnit,
    scoreLabel + ": " + summary.score + "/100" + (coverage.complete ? " (" + summary.grade + ")" : " " + provisional + " [PROVISIONAL] — " + reviewText(locale, "Provisional score; grade not verified")),
    findingsLabel + ": " + summary.findings,
    issuesLabel + ": " + coverage.issues.length,
    caveat,
    ""
  ].join("\n");
}

// Render only summary fields from an already validated portable snapshot.
export function renderSnapshotInspection({ report }, asJson = false, locale = "en") {
  const { generatedAt, tool, version, coverage, summary } = report;
  const { filesRead, filesDiscovered, bytesRead } = coverage.counts;
  if (asJson) {
    return JSON.stringify({
      capturedAt: generatedAt,
      tool,
      toolVersion: version,
      coverage: { complete: coverage.complete, filesRead, filesDiscovered, bytesRead, issues: coverage.issues.length },
      score: { value: summary.score, grade: summary.grade, provisional: !coverage.complete },
      findings: summary.findings
    }, null, 2) + "\n";
  }
  if (locale !== "en") return renderLocalizedInspection(report, locale);
  return [
    "VEYROST REVIEW SNAPSHOT",
    "Captured (UTC): " + generatedAt,
    "Tool: " + tool + " " + version,
    "Coverage: " + (coverage.complete ? "COMPLETE for the declared policy" : "INCOMPLETE"),
    "Files read: " + filesRead + "/" + filesDiscovered + " · " + bytesRead + " bytes",
    "Score: " + summary.score + "/100 (" + (coverage.complete ? summary.grade : "grade not verified") + ")" + (coverage.complete ? "" : " [PROVISIONAL]"),
    "Findings recorded: " + summary.findings,
    "Coverage issues recorded: " + coverage.issues.length,
    "Valid snapshot structure and integrity. This does not verify authenticity or run a comparison.",
    ""
  ].join("\n");
}

// Reuse the existing compact human projection; only the presentation changes.
// Each field and the existing integrity caveat are rendered as literal Markdown.
export function renderSnapshotInspectionMarkdown(snapshot, locale = "en") {
  const [title, ...fields] = renderSnapshotInspection(snapshot, false, locale).trimEnd().split("\n");
  const caveat = fields.pop();
  return [
    "# " + safeMarkdown(title), "",
    ...fields.map(field => "- " + safeMarkdown(field)), "",
    safeMarkdown(caveat), ""
  ].join("\n");
}
