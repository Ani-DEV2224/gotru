import { Globe2, ChevronDown } from "lucide-react";
import { useContext, useEffect, useState, type ReactNode } from "react";
import { languages, LanguageContext, useTranslation, type Language } from "../utils/language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("gotru-language");
    return saved && Object.hasOwn(languages, saved) ? saved as Language : "en";
  });
  useEffect(() => { localStorage.setItem("gotru-language", language); document.documentElement.lang = language; }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}
export function LanguageSelector() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = useTranslation();
  return <label className="gotru-language" title={t("Language")}>
    <Globe2 size={16} aria-hidden="true" />
    <span className="gotru-language-code" aria-hidden="true">{language.toUpperCase()}</span>
    <ChevronDown size={13} aria-hidden="true" />
    <select aria-label={t("Language")} value={language} onChange={event => setLanguage(event.target.value as Language)}>
      {Object.entries(languages).map(([code, name]) => <option value={code} key={code}>{name}</option>)}
    </select>
  </label>;
}
