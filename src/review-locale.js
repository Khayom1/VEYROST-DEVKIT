// Human-facing review text locales are independent of the HTML report
// registry. Preserve the original nine translations verbatim; additional
// terminal locales translate only existing aggregate presentation keys.
import { htmlText } from "./html-locale.js";

export const REVIEW_LOCALES = Object.freeze(["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az"]);
export const REVIEW_LOCALE_LIST = REVIEW_LOCALES.join(", ");
export function isReviewLocale(value) { return REVIEW_LOCALES.includes(value); }

const rows = [
  ["Coverage", "Copertura", "Cakupan", "Əhatə"],
  ["COMPLETE", "COMPLETA (COMPLETE)", "LENGKAP (COMPLETE)", "TAM (COMPLETE)"],
  ["INCOMPLETE", "INCOMPLETA (INCOMPLETE)", "TIDAK LENGKAP (INCOMPLETE)", "NATAMAM (INCOMPLETE)"],
  ["PASS", "SUPERATO (PASS)", "LULUS (PASS)", "KEÇDİ (PASS)"],
  ["FAIL", "NON SUPERATO (FAIL)", "TIDAK LULUS (FAIL)", "KEÇMƏDİ (FAIL)"],
  ["INCOMPATIBLE", "INCOMPATIBILE (INCOMPATIBLE)", "TIDAK KOMPATIBEL (INCOMPATIBLE)", "UYĞUN DEYİL (INCOMPATIBLE)"],
  ["critical", "critico", "kritis", "kritik"],
  ["high", "alto", "tinggi", "yüksək"],
  ["medium", "medio", "sedang", "orta"],
  ["low", "basso", "rendah", "aşağı"],
  ["info", "informativo", "informasi", "məlumat"],
  ["none", "disattivata", "dinonaktifkan", "söndürülüb"],
  ["Introduced", "Nuovi rilievi", "Temuan baru", "Yeni tapıntılar"],
  ["Worsened", "Peggiorati", "Memburuk", "Pisləşən"],
  ["Persisting debt", "Problemi persistenti", "Masalah yang masih ada", "Qalan problemlər"],
  ["Resolved", "Risolti", "Terselesaikan", "Həll edilən"],
  ["Unobserved — resolution unconfirmed", "Non osservati — risoluzione non confermata", "Tidak teramati — penyelesaian belum terkonfirmasi", "Müşahidə olunmayan — həlli təsdiqlənməyib"],
  ["Before snapshot", "Istantanea precedente", "Snapshot awal", "Əvvəlki vəziyyət qeydi"],
  ["After snapshot", "Istantanea successiva", "Snapshot sesudah", "Sonrakı vəziyyət qeydi"],
  ["{status} · {read}/{discovered} files read · {bytes} bytes", "{status} · {read}/{discovered} file letti · {bytes} byte", "{status} · {read}/{discovered} berkas dibaca · {bytes} byte", "{status} · {read}/{discovered} fayl oxunub · {bytes} bayt"],
  ["VEYROST review — {status}", "Revisione VEYROST — {status}", "Tinjauan VEYROST — {status}", "VEYROST baxışı — {status}"],
  ["Comparison is provisional. Missing findings are unobserved, never confirmed resolved.", "Il confronto è provvisorio. I rilievi mancanti non sono osservati: non si può confermare che siano risolti.", "Perbandingan bersifat sementara. Temuan yang hilang tidak teramati; penyelesaiannya tidak terkonfirmasi.", "Müqayisə ilkin xarakter daşıyır. Görünməyən tapıntılar müşahidə olunmayıb; onların həlli təsdiqlənməyib."],
  ["Introduced or worsened findings meet the {threshold} threshold.", "I rilievi nuovi o peggiorati raggiungono la soglia {threshold}.", "Temuan baru atau yang memburuk mencapai ambang {threshold}.", "Yeni və ya pisləşən tapıntılar {threshold} həddinə çatıb."],
  ["No introduced or worsened findings meet the {threshold} threshold. Existing debt remains visible.", "Nessun rilievo nuovo o peggiorato raggiunge la soglia {threshold}. I problemi esistenti restano visibili.", "Tidak ada temuan baru atau memburuk yang mencapai ambang {threshold}. Masalah yang sudah ada tetap terlihat.", "Yeni və ya pisləşən tapıntılar {threshold} həddinə çatmayıb. Mövcud problemlər görünməyə davam edir."],
  ["Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.", "La soglia dei rilievi è disattivata ({threshold}). I problemi esistenti restano visibili. Completezza e compatibilità restano necessarie.", "Ambang temuan dinonaktifkan ({threshold}). Masalah yang sudah ada tetap terlihat. Kelengkapan dan kompatibilitas tetap diperlukan.", "Tapıntı həddi söndürülüb ({threshold}). Mövcud problemlər görünür. Tamlıq və uyğunluq tələbləri qüvvədə qalır."],
  ["Exit {exit} · threshold {threshold}", "Codice di uscita {exit} · soglia {threshold}", "Kode keluar {exit} · ambang {threshold}", "Çıxış kodu {exit} · hədd {threshold}"],
  ["Observed scores (provisional)", "Punteggi osservati (provvisori)", "Skor teramati (sementara)", "Müşahidə olunan ballar (ilkin)"],
  ["Health score", "Punteggio di salute", "Skor kondisi", "Vəziyyət balı"],
  ["Why this comparison cannot pass:", "Perché questo confronto non può essere superato:", "Alasan perbandingan ini tidak dapat lulus:", "Bu müqayisənin keçə bilməməsinin səbəbi:"],
  ["Use --format text for individual findings, coverage issues and checks.", "Usa --format text per i singoli rilievi, i problemi di copertura e i controlli.", "Gunakan --format text untuk temuan individual, masalah cakupan, dan pemeriksaan.", "Ayrı-ayrı tapıntılar, əhatə problemləri və yoxlamalar üçün --format text istifadə edin."],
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
