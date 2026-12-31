// Fixed localized acknowledgments for successful saves of compact human
// review output. No path or report detail enters these presentation strings.
import { REVIEW_LOCALES } from "./review-locale.js";

const notices = {
  tg: ["Хулосаи тафтиши сабт дар файли дархостшуда ҳифз шуд. Рамзи анҷом: {exit}.", "Хулосаи муқоиса дар файли дархостшуда ҳифз шуд. Рамзи анҷом: {exit}."],
  ru: ["Сводка снимка сохранена в указанном файле. Код завершения: {exit}.", "Сводка сравнения сохранена в указанном файле. Код завершения: {exit}."],
  uz: ["Holat nusxasi xulosasi so‘ralgan faylga saqlandi. Chiqish kodi: {exit}.", "Taqqoslash xulosasi so‘ralgan faylga saqlandi. Chiqish kodi: {exit}."],
  tr: ["Anlık görüntü özeti istenen dosyaya kaydedildi. Çıkış kodu: {exit}.", "Karşılaştırma özeti istenen dosyaya kaydedildi. Çıkış kodu: {exit}."],
  es: ["Resumen de la instantánea guardado en el archivo solicitado. Código de salida: {exit}.", "Resumen de la comparación guardado en el archivo solicitado. Código de salida: {exit}."],
  fr: ["Résumé de l’instantané enregistré dans le fichier demandé. Code de sortie : {exit}.", "Résumé de la comparaison enregistré dans le fichier demandé. Code de sortie : {exit}."],
  de: ["Zusammenfassung der Momentaufnahme in der gewählten Datei gespeichert. Exitcode: {exit}.", "Vergleichszusammenfassung in der gewählten Datei gespeichert. Exitcode: {exit}."],
  pt: ["Resumo do instantâneo salvo no arquivo solicitado. Código de saída: {exit}.", "Resumo da comparação salvo no arquivo solicitado. Código de saída: {exit}."],
  it: ["Riepilogo dell’istantanea salvato nel file richiesto. Codice di uscita: {exit}.", "Riepilogo del confronto salvato nel file richiesto. Codice di uscita: {exit}."],
  id: ["Ringkasan snapshot disimpan ke berkas yang diminta. Kode keluar: {exit}.", "Ringkasan perbandingan disimpan ke berkas yang diminta. Kode keluar: {exit}."],
  az: ["Vəziyyət qeydinin xülasəsi istənilən faylda saxlanıldı. Çıxış kodu: {exit}.", "Müqayisə xülasəsi istənilən faylda saxlanıldı. Çıxış kodu: {exit}."],
  zh: ["快照摘要已保存到指定文件。退出码：{exit}。", "比较摘要已保存到指定文件。退出码：{exit}。"],
  hi: ["स्नैपशॉट सारांश अनुरोधित फ़ाइल में सहेजा गया। निकास कोड: {exit}।", "तुलना सारांश अनुरोधित फ़ाइल में सहेजा गया। निकास कोड: {exit}।"],
  ja: ["スナップショットの概要を指定したファイルに保存しました。終了コード: {exit}。", "比較の概要を指定したファイルに保存しました。終了コード: {exit}。"],
};

if (Object.keys(notices).join(",") !== REVIEW_LOCALES.filter(locale => locale !== "en").join(",") ||
    Object.values(notices).some(pair => pair.length !== 2 ||
      pair.some(text => (text.match(/\{exit\}/g) ?? []).length !== 1))) {
  throw new Error("Incomplete localized review save acknowledgment.");
}

// Only explicit non-English compact review formats use this notice. It
// describes a completed file write, never an approved gate or a clean scan.
export function localizedReviewSaveNotice(locale, command, exitCode) {
  if (!Object.hasOwn(notices,locale) || !["inspect","compare"].includes(command)) {
    throw new TypeError("Unsupported localized review save notice.");
  }
  return notices[locale][command === "inspect" ? 0 : 1].replace("{exit}",String(exitCode)) + "\n";
}
