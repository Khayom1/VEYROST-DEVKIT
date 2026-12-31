// Human-facing review text locales are independent of the HTML report
// registry. Preserve the original nine translations verbatim; additional
// terminal locales translate only existing aggregate presentation keys.
import { htmlText } from "./html-locale.js";

export const REVIEW_LOCALES = Object.freeze(["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"]);
export const REVIEW_LOCALE_LIST = REVIEW_LOCALES.join(", ");
export function isReviewLocale(value) { return REVIEW_LOCALES.includes(value); }

const rows = [
  ["Check changes: regressions {regressions} · improvements {improvements}", "Variazioni dei controlli: regressioni {regressions} · miglioramenti {improvements}", "Perubahan pemeriksaan: kemunduran {regressions} · perbaikan {improvements}", "Yoxlama dəyişiklikləri: pisləşmələr {regressions} · yaxşılaşmalar {improvements}", "检查变化：退步 {regressions} · 改进 {improvements}", "जाँच में बदलाव: गिरावट {regressions} · सुधार {improvements}", "チェックの変化：悪化 {regressions} · 改善 {improvements}"],
  ["Observed check changes (provisional): regressions {regressions} · improvements {improvements}", "Variazioni osservate dei controlli (provvisorie): regressioni {regressions} · miglioramenti {improvements}", "Perubahan pemeriksaan teramati (sementara): kemunduran {regressions} · perbaikan {improvements}", "Müşahidə olunan yoxlama dəyişiklikləri (ilkin): pisləşmələr {regressions} · yaxşılaşmalar {improvements}", "观察到的检查变化（暂定）：退步 {regressions} · 改进 {improvements}", "जाँच में देखे गए बदलाव (अस्थायी): गिरावट {regressions} · सुधार {improvements}", "観測されたチェックの変化（暫定）：悪化 {regressions} · 改善 {improvements}"],
  ["Provisional score; grade not verified", "Punteggio provvisorio; voto non verificato", "Skor sementara; peringkat belum terverifikasi", "İlkin bal; qiymət təsdiqlənməyib", "暂定评分；等级未验证", "अस्थायी स्कोर; ग्रेड सत्यापित नहीं", "暫定スコア；評価は未確認"],
  ["This is not a verified score change.", "Questa non è una variazione verificata del punteggio.", "Ini bukan perubahan skor yang terverifikasi.", "Bu, təsdiqlənmiş bal dəyişikliyi deyil.", "这不是已验证的评分变化。", "यह सत्यापित स्कोर परिवर्तन नहीं है।", "これは確認済みのスコア変化ではありません。"],
  ["Read {read} of {discovered} enumerated files · {bytes} bytes read", "Letti {read} di {discovered} file enumerati · {bytes} byte letti", "Dibaca {read} dari {discovered} berkas terdaftar · {bytes} byte dibaca", "Siyahıya alınmış {discovered} fayldan {read} oxunub · {bytes} bayt oxunub", "已读取 {discovered} 个列出文件中的 {read} 个 · 已读取 {bytes} 字节", "सूचीबद्ध {discovered} फ़ाइलों में से {read} पढ़ीं · {bytes} बाइट पढ़े", "列挙した {discovered} ファイルのうち {read} 件を読み込み · {bytes} バイト読み込み"],
  ["The coverage issue list exceeded its retention limit. MAX_ISSUES replaces the last issue slot; the number of omitted issues is not recorded. Resolve underlying coverage problems and recapture.", "L'elenco dei problemi di copertura ha superato il limite di conservazione. MAX_ISSUES sostituisce l'ultima voce; il numero di problemi omessi non è registrato. Risolvi i problemi di copertura e acquisisci di nuovo.", "Daftar masalah cakupan melampaui batas penyimpanan. MAX_ISSUES menggantikan entri terakhir; jumlah masalah yang tidak dicatat tidak diketahui. Atasi masalah cakupan dan ambil snapshot ulang.", "Əhatə problemlərinin siyahısı saxlama həddini aşıb. MAX_ISSUES son qeyd yerini əvəz edir; buraxılmış problemlərin sayı qeydə alınmayıb. Əhatə problemlərini həll edin və yenidən qeyd alın.", "覆盖范围问题列表超出保留上限。MAX_ISSUES 替代最后一条；未记录的问题数量未知。解决覆盖范围问题后重新捕获。", "कवरेज समस्याओं की सूची संग्रह सीमा पार कर गई। MAX_ISSUES अंतिम प्रविष्टि की जगह लेता है; छोड़ी गई समस्याओं की संख्या दर्ज नहीं है। कवरेज समस्याएँ हल करके फिर कैप्चर करें।", "対象範囲の問題一覧が保持上限を超えました。MAX_ISSUES は最後の枠を置き換え、未記録の問題数は不明です。対象範囲の問題を解消して再取得してください。"],

  ["Coverage", "Copertura", "Cakupan", "Əhatə", "覆盖范围", "कवरेज", "対象範囲"],
  ["COMPLETE", "COMPLETA (COMPLETE)", "LENGKAP (COMPLETE)", "TAM (COMPLETE)", "完整 (COMPLETE)", "पूर्ण (COMPLETE)", "完全 (COMPLETE)"],
  ["INCOMPLETE", "INCOMPLETA (INCOMPLETE)", "TIDAK LENGKAP (INCOMPLETE)", "NATAMAM (INCOMPLETE)", "不完整 (INCOMPLETE)", "अपूर्ण (INCOMPLETE)", "不完全 (INCOMPLETE)"],
  ["PASS", "SUPERATO (PASS)", "LULUS (PASS)", "KEÇDİ (PASS)", "通过 (PASS)", "उत्तीर्ण (PASS)", "合格 (PASS)"],
  ["FAIL", "NON SUPERATO (FAIL)", "TIDAK LULUS (FAIL)", "KEÇMƏDİ (FAIL)", "未通过 (FAIL)", "अनुत्तीर्ण (FAIL)", "不合格 (FAIL)"],
  ["INCOMPATIBLE", "INCOMPATIBILE (INCOMPATIBLE)", "TIDAK KOMPATIBEL (INCOMPATIBLE)", "UYĞUN DEYİL (INCOMPATIBLE)", "不兼容 (INCOMPATIBLE)", "असंगत (INCOMPATIBLE)", "互換性なし (INCOMPATIBLE)"],
  ["critical", "critico", "kritis", "kritik", "严重", "अत्यंत गंभीर", "重大"],
  ["high", "alto", "tinggi", "yüksək", "高", "उच्च", "高"],
  ["medium", "medio", "sedang", "orta", "中", "मध्यम", "中"],
  ["low", "basso", "rendah", "aşağı", "低", "निम्न", "低"],
  ["info", "informativo", "informasi", "məlumat", "信息", "जानकारी", "情報"],
  ["none", "disattivata", "dinonaktifkan", "söndürülüb", "已禁用", "बंद", "無効"],
  ["Introduced", "Nuovi rilievi", "Temuan baru", "Yeni tapıntılar", "新增发现", "नए निष्कर्ष", "新規指摘"],
  ["Worsened", "Peggiorati", "Memburuk", "Pisləşən", "恶化的发现", "बिगड़े निष्कर्ष", "悪化した指摘"],
  ["Persisting debt", "Problemi persistenti", "Masalah yang masih ada", "Qalan problemlər", "仍存在的问题", "मौजूदा समस्याएँ", "残存する課題"],
  ["Resolved", "Risolti", "Terselesaikan", "Həll edilən", "已解决", "हल हुए", "解消済み"],
  ["Unobserved — resolution unconfirmed", "Non osservati — risoluzione non confermata", "Tidak teramati — penyelesaian belum terkonfirmasi", "Müşahidə olunmayan — həlli təsdiqlənməyib", "未观察到 — 尚未确认已解决", "नहीं देखे गए — समाधान की पुष्टि नहीं", "未観測 — 解消は未確認"],
  ["Before snapshot", "Istantanea precedente", "Snapshot awal", "Əvvəlki vəziyyət qeydi", "之前的快照", "पहले का स्नैपशॉट", "変更前のスナップショット"],
  ["After snapshot", "Istantanea successiva", "Snapshot sesudah", "Sonrakı vəziyyət qeydi", "之后的快照", "बाद का स्नैपशॉट", "変更後のスナップショット"],
  ["{status} · {read}/{discovered} files read · {bytes} bytes", "{status} · {read}/{discovered} file letti · {bytes} byte", "{status} · {read}/{discovered} berkas dibaca · {bytes} byte", "{status} · {read}/{discovered} fayl oxunub · {bytes} bayt", "{status} · 已读取 {read}/{discovered} 个文件 · {bytes} 字节", "{status} · {read}/{discovered} फ़ाइलें पढ़ी गईं · {bytes} बाइट", "{status} · 読み込み {read}/{discovered} ファイル · {bytes} バイト"],
  ["VEYROST review — {status}", "Revisione VEYROST — {status}", "Tinjauan VEYROST — {status}", "VEYROST baxışı — {status}", "VEYROST 审查 — {status}", "VEYROST समीक्षा — {status}", "VEYROST レビュー — {status}"],
  ["Comparison is provisional. Missing findings are unobserved, never confirmed resolved.", "Il confronto è provvisorio. I rilievi mancanti non sono osservati: non si può confermare che siano risolti.", "Perbandingan bersifat sementara. Temuan yang hilang tidak teramati; penyelesaiannya tidak terkonfirmasi.", "Müqayisə ilkin xarakter daşıyır. Görünməyən tapıntılar müşahidə olunmayıb; onların həlli təsdiqlənməyib.", "比较结果为暂定。未出现的发现属于未观察到，不能确认已解决。", "तुलना अस्थायी है। जो निष्कर्ष दिखाई नहीं दिए, वे अप्रेक्षित हैं; उन्हें हल हुआ नहीं मान सकते।", "比較結果は暫定です。見つからなかった指摘は未観測であり、解消済みとは確認できません。"],
  ["Introduced or worsened findings meet the {threshold} threshold.", "I rilievi nuovi o peggiorati raggiungono la soglia {threshold}.", "Temuan baru atau yang memburuk mencapai ambang {threshold}.", "Yeni və ya pisləşən tapıntılar {threshold} həddinə çatıb.", "新增或恶化的发现已达到 {threshold} 阈值。", "नए या बिगड़े निष्कर्ष {threshold} सीमा तक पहुँचे हैं।", "新規または悪化した指摘が {threshold} のしきい値に達しています。"],
  ["No introduced or worsened findings meet the {threshold} threshold. Existing debt remains visible.", "Nessun rilievo nuovo o peggiorato raggiunge la soglia {threshold}. I problemi esistenti restano visibili.", "Tidak ada temuan baru atau memburuk yang mencapai ambang {threshold}. Masalah yang sudah ada tetap terlihat.", "Yeni və ya pisləşən tapıntılar {threshold} həddinə çatmayıb. Mövcud problemlər görünməyə davam edir.", "没有新增或恶化的发现达到 {threshold} 阈值。已有问题仍然可见。", "कोई नया या बिगड़ा निष्कर्ष {threshold} सीमा तक नहीं पहुँचा। मौजूदा समस्याएँ अब भी दिखाई देती हैं।", "新規または悪化した指摘は {threshold} のしきい値に達していません。既存の課題は引き続き表示されます。"],
  ["Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.", "La soglia dei rilievi è disattivata ({threshold}). I problemi esistenti restano visibili. Completezza e compatibilità restano necessarie.", "Ambang temuan dinonaktifkan ({threshold}). Masalah yang sudah ada tetap terlihat. Kelengkapan dan kompatibilitas tetap diperlukan.", "Tapıntı həddi söndürülüb ({threshold}). Mövcud problemlər görünür. Tamlıq və uyğunluq tələbləri qüvvədə qalır.", "发现阈值已禁用 ({threshold})。已有问题仍然可见；完整性和兼容性要求仍然有效。", "निष्कर्षों की सीमा बंद है ({threshold})। मौजूदा समस्याएँ दिखाई देती हैं; पूर्णता और संगतता की शर्तें अब भी लागू हैं।", "指摘のしきい値は無効です ({threshold})。既存の課題は残り、完全性と互換性の要件は引き続き適用されます。"],
  ["Exit {exit} · threshold {threshold}", "Codice di uscita {exit} · soglia {threshold}", "Kode keluar {exit} · ambang {threshold}", "Çıxış kodu {exit} · hədd {threshold}", "退出码 {exit} · 阈值 {threshold}", "निकास कोड {exit} · सीमा {threshold}", "終了コード {exit} · しきい値 {threshold}"],
  ["Observed scores (provisional)", "Punteggi osservati (provvisori)", "Skor teramati (sementara)", "Müşahidə olunan ballar (ilkin)", "观察到的评分（暂定）", "देखे गए स्कोर (अस्थायी)", "観測スコア（暫定）"],
  ["Health score", "Punteggio di salute", "Skor kondisi", "Vəziyyət balı", "健康度评分", "स्थिति स्कोर", "健全性スコア"],
  ["Why this comparison cannot pass:", "Perché questo confronto non può essere superato:", "Alasan perbandingan ini tidak dapat lulus:", "Bu müqayisənin keçə bilməməsinin səbəbi:", "此比较无法通过的原因：", "यह तुलना उत्तीर्ण क्यों नहीं हो सकती:", "この比較が合格できない理由:"],
  ["Use --format text for individual findings, coverage issues and checks.", "Usa --format text per i singoli rilievi, i problemi di copertura e i controlli.", "Gunakan --format text untuk temuan individual, masalah cakupan, dan pemeriksaan.", "Ayrı-ayrı tapıntılar, əhatə problemləri və yoxlamalar üçün --format text istifadə edin.", "使用 --format text 查看单项发现、覆盖范围问题和检查结果。", "अलग-अलग निष्कर्ष, कवरेज समस्याएँ और जाँचें देखने के लिए --format text इस्तेमाल करें।", "個別の指摘、対象範囲の問題、チェックの詳細を見るには --format text を指定してください。"],
];
const extraLocales = REVIEW_LOCALES.slice(9);
const table = new Map(rows.map(row => [row[0], row]));
const placeholders = text => [...text.matchAll(/\{([a-z]+)\}/g)].map(match => match[1]).sort().join(",");
if (table.size !== rows.length || rows.some(row => row.length !== extraLocales.length + 1 ||
    row.some(phrase => !phrase || placeholders(phrase) !== placeholders(row[0])))) {
  throw new Error("Incomplete local review text translation table.");
}

export function reviewText(locale, key, values = {}) {
  if (!isReviewLocale(locale)) throw new TypeError("Unsupported review text locale.");
  const extraIndex = extraLocales.indexOf(locale);
  if (extraIndex < 0) return htmlText(locale, key, values);
  const phrase = table.get(key)?.[extraIndex + 1];
  if (typeof phrase !== "string") throw new TypeError("Missing review text translation.");
  return phrase.replace(/\{([a-z]+)\}/g, (_, name) => String(values[name] ?? ""));
}
