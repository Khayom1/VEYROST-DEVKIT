import { HTML_LOCALES, isHtmlLocale } from "./html-locale.js";
import { REVIEW_LOCALES, isReviewLocale } from "./review-locale.js";

// Display metadata, not a registry of supported formats. The actual
// capabilities come only from the existing independent locale registries.
const names = Object.freeze({
  en: "English",
  tg: "Tajik (Тоҷикӣ)",
  ru: "Russian (Русский)",
  uz: "Uzbek, Latin (O‘zbekcha)",
  tr: "Turkish (Türkçe)",
  es: "Spanish (Español)",
  fr: "French (Français)",
  de: "German (Deutsch)",
  pt: "Portuguese (Português)",
  it: "Italian (Italiano)",
  id: "Indonesian (Bahasa Indonesia)",
  az: "Azerbaijani, Latin (Azərbaycanca)",
  zh: "Simplified Chinese (简体中文)",
  hi: "Hindi (हिन्दी)",
  ja: "Japanese (日本語)"
});

// A static language chooser; no snapshot, path or configuration is
// involved. Unknown future language names are shown as their code, while
// actual support always follows the format-specific registries.
export function renderReviewLocales() {
  const codes = [...new Set([...REVIEW_LOCALES, ...HTML_LOCALES])];
  return [
    "VEYROST REVIEW — available language codes",
    "Choose a code supported by the desired format. English (en) is the default.",
    "Compact review: guide, inspect text/Markdown, and compare summary/summary-md.",
    "HTML: the translated report interface, not individual finding text.",
    "",
    "Code | Language | Compact review | HTML",
    ...codes.map(code => [
      code,
      Object.hasOwn(names, code) ? names[code] : code,
      isReviewLocale(code) ? "yes" : "no",
      isHtmlLocale(code) ? "yes" : "no"
    ].join(" | ")),
    "",
    "If HTML is unavailable in a language, select a supported code such as en explicitly.",
    "JSON formats and detailed text/Markdown reports do not take --locale.",
    "This list describes only the installed output locales, not a project or review result.",
    ""
  ].join("\n");
}
